import { reserveStock, releaseStock } from "@/lib/orders/inventory";
import { createHash, randomUUID } from "node:crypto";
import { confirmOrderPayment, PaymentConfirmationAuthError, PaymentConfirmationTransitionError } from "@/lib/adapters/payment-confirmation";
import { validateVoucher } from "@/lib/adapters/voucher";
import { ApiError, invalidInput, notFound } from "@/lib/api/http";
import {
  buildBankTransferInstruction, calculateShippingFee, generateOrderCode, getInitialOrderStatuses,
  isOrderStatus, isPaymentMethod, isPaymentStatus,
} from "@/lib/constants/order";
import type { DbExecutor } from "@/lib/db/client";
import { findProduct, getStoreDatabase } from "@/lib/products/repository";
import type { SessionUser } from "@/types/auth";
import { findProductVariant, resolveCartUnit } from "@/types/cart";
import { shippingError } from "@/types/checkout";
import type { CreateOrderItemInput, CreateOrderRequest, Order, OrderItem, OrderStatus, ShippingDetails } from "@/types/order";

type OrderRow = Omit<Order, "shipping" | "items"> & {
  recipientName: string;
  phone: string;
  address: string;
  note: string | null;
};

const orderFields = `
  id, order_code AS "orderCode", buyer_id AS "buyerId", recipient_name AS "recipientName",
  phone, address, note, payment_method AS "paymentMethod", order_status AS "orderStatus",
  payment_status AS "paymentStatus", subtotal, discount_amount AS "discountAmount",
  shipping_fee AS "shippingFee", total_amount AS "totalAmount", voucher_code AS "voucherCode",
  bank_transfer_info AS "bankTransferInfo", created_at AS "createdAt", updated_at AS "updatedAt"
`;
const itemFields = `
  id, order_id AS "orderId", product_id AS "productId", product_slug AS "productSlug",
  product_name AS "productName", product_image AS "productImage", unit, unit_label AS "unitLabel",
  unit_price AS "unitPrice", quantity, line_total AS "lineTotal"
`;

function asOrder(row: OrderRow, items: OrderItem[]): Order {
  const { recipientName, phone, address, note, ...fields } = row;
  return {
    ...fields,
    shipping: { recipientName, phone, address, note: note ?? undefined },
    bankTransferInfo: fields.bankTransferInfo ?? undefined,
    items,
  };
}

function orderConflict(message: string) {
  return new ApiError(409, "ORDER_CONFLICT", message);
}

function readText(value: unknown, field: string, max: number, required = true): string {
  if (value == null && !required) return "";
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    throw invalidInput(`Thông tin ${field} không hợp lệ.`);
  }
  return value.trim();
}

function orderInput(body: Record<string, unknown>): CreateOrderRequest {
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 200) {
    throw invalidInput("Giỏ hàng phải có từ 1 đến 200 dòng sản phẩm.");
  }
  if (!isPaymentMethod(body.paymentMethod)) throw invalidInput("Phương thức thanh toán không hợp lệ.");
  if (!body.shipping || typeof body.shipping !== "object" || Array.isArray(body.shipping)) {
    throw invalidInput("Thiếu thông tin giao hàng.");
  }
  const fields = body.shipping as Record<string, unknown>;
  const shipping: ShippingDetails = {
    recipientName: readText(fields.recipientName, "tên người nhận", 120),
    phone: readText(fields.phone, "điện thoại", 25),
    address: readText(fields.address, "địa chỉ", 500),
    note: readText(fields.note, "ghi chú", 500, false) || undefined,
  };
  const issue = shippingError(shipping);
  if (issue) throw invalidInput(issue);
  const items = body.items.map((item): CreateOrderItemInput => {
    if (!item || typeof item !== "object" || !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 || item.quantity > 2147483647) {
      throw invalidInput("Số lượng sản phẩm không hợp lệ.");
    }
    return {
      productId: readText(item.productId, "mã sản phẩm", 255),
      unit: readText(item.unit, "đơn vị", 60, false) || undefined,
      quantity: item.quantity,
    };
  });
  return {
    items,
    shipping,
    paymentMethod: body.paymentMethod,
    voucherCode: readText(body.voucherCode, "mã giảm giá", 64, false).toUpperCase() || null,
  };
}

async function readItems(db: DbExecutor, orderId: string) {
  const result = await db.query<OrderItem>(`SELECT ${itemFields} FROM order_items WHERE order_id = $1 ORDER BY id`, [orderId]);
  return result.rows;
}

async function findOrderRow(db: DbExecutor, key: string): Promise<OrderRow | undefined> {
  const result = await db.query<OrderRow>(
    `SELECT ${orderFields} FROM orders WHERE id = $1 OR order_code = $1`, [key]
  );
  return result.rows[0];
}

const unavailableProduct = () => orderConflict("Một sản phẩm hoặc đơn vị bán không còn đủ hàng.");

export async function priceOrder(db: DbExecutor, input: CreateOrderItemInput[]) {
  const lines = new Map<string, OrderItem & { category?: string }>();
  for (const item of input) {
    const product = await findProduct(db, item.productId);
    if (!product) throw unavailableProduct();
    const unit = item.unit && item.unit !== "default" ? item.unit : resolveCartUnit(product);
    const variant = findProductVariant(product, unit);
    if (product.variants?.length ? !variant : unit !== resolveCartUnit(product)) throw unavailableProduct();
    const stock = variant?.stock ?? product.stock;
    const unitPrice = variant?.price ?? product.price;
    const key = `${product.id}::${unit}`;
    const quantity = (lines.get(key)?.quantity ?? 0) + item.quantity;
    const lineTotal = unitPrice * quantity;
    if (quantity > stock || unitPrice < 0 || !Number.isSafeInteger(lineTotal) || lineTotal > 2147483647) {
      throw unavailableProduct();
    }
    lines.set(key, {
      productId: product.id, productSlug: product.slug, productName: product.name, productImage: product.image,
      unit, unitLabel: variant?.label ?? (unit === "default" ? "Sản phẩm" : unit),
      quantity, unitPrice, lineTotal, category: product.category,
    });
  }
  return [...lines.values()];
}

function makeOrderId(userId: string, key: string | null): string {
  if (!key) return randomUUID();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(key)) throw invalidInput("Mã gửi lại đơn hàng không hợp lệ.");
  return createHash("sha256").update(JSON.stringify([userId, key])).digest("hex");
}

export async function createOrder(body: Record<string, unknown>, actor: SessionUser, key: string | null) {
  const requested = orderInput(body);
  const id = makeOrderId(actor.userId, key);
  const db = await getStoreDatabase();
  try {
    return await db.transaction(async (tx) => {
      const existing = key && await findOrderRow(tx, id);
      if (existing) return { order: asOrder(existing, await readItems(tx, id)), replayed: true };
      const lines = await priceOrder(tx, requested.items);
      const subtotal = lines.reduce((sum, item) => sum + item.lineTotal, 0);
      if (subtotal > 2147483647) throw invalidInput("Giá trị đơn hàng vượt quá giới hạn.");

      const baseShipping = calculateShippingFee(subtotal);
      let discountAmount = 0;
      let shippingFee = baseShipping;
      if (requested.voucherCode) {
        const voucher = await validateVoucher({
          code: requested.voucherCode, subtotal, shippingFee, userId: actor.userId,
          items: lines.map(({ productId, unit, quantity, unitPrice, lineTotal, category }) =>
            ({ productId, unit, quantity, unitPrice, lineTotal, category })),
        });
        if (!voucher.valid) throw new ApiError(400, `VOUCHER_${voucher.status}`, voucher.message);
        const shippingDiscount = Math.min(baseShipping, Math.max(0, voucher.shippingDiscount ?? 0));
        shippingFee -= shippingDiscount;
        discountAmount = Math.min(subtotal, Math.max(0, voucher.discountAmount - shippingDiscount));
      }
      const totalAmount = subtotal - discountAmount + shippingFee;
      if (!Number.isSafeInteger(totalAmount) || totalAmount > 2147483647) {
        throw invalidInput("Tổng thanh toán không hợp lệ.");
      }
      const code = generateOrderCode();
      const statuses = getInitialOrderStatuses(requested.paymentMethod);
      const bankTransfer = requested.paymentMethod === "BANK_TRANSFER"
        ? buildBankTransferInstruction(code, totalAmount)
        : null;
      const shipping = requested.shipping;
      const inserted = await tx.query<OrderRow>(
        `INSERT INTO orders (id, order_code, buyer_id, recipient_name, phone, address, note,
         payment_method, order_status, payment_status, subtotal, discount_amount, shipping_fee,
         total_amount, voucher_code, bank_transfer_info)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING ${orderFields}`,
        [id, code, actor.userId, shipping.recipientName, shipping.phone, shipping.address, shipping.note ?? null,
          requested.paymentMethod, statuses.orderStatus, statuses.paymentStatus, subtotal, discountAmount, shippingFee,
          totalAmount, requested.voucherCode, bankTransfer ? JSON.stringify(bankTransfer) : null]
      );
      await reserveStock(tx, "orders", id, lines);
      const items: OrderItem[] = [];
      for (const line of lines) {
        const insertedItem = await tx.query<OrderItem>(
          `INSERT INTO order_items (id, order_id, product_id, product_slug, product_name, product_image,
           unit, unit_label, unit_price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING ${itemFields}`,
          [randomUUID(), id, line.productId, line.productSlug, line.productName, line.productImage,
            line.unit, line.unitLabel, line.unitPrice, line.quantity, line.lineTotal]
        );
        items.push(insertedItem.rows[0]);
      }
      return { order: asOrder(inserted.rows[0], items), replayed: false };
    });
  } catch (error) {
    if (key && error && typeof error === "object" && "code" in error && error.code === "23505") {
      const existing = await findOrderRow(db, id);
      if (existing) return { order: asOrder(existing, await readItems(db, id)), replayed: true };
    }
    throw error;
  }
}

export async function listOrders(actor: SessionUser, all: boolean) {
  const db = await getStoreDatabase();
  const rows = await db.query<OrderRow>(`SELECT ${orderFields} FROM orders
    ${all ? "" : "WHERE buyer_id = $1"} ORDER BY created_at DESC, id DESC`, all ? [] : [actor.userId]);
  return Promise.all(rows.rows.map(async (row) => asOrder(row, await readItems(db, row.id))));
}

export async function readOrder(key: string, actor: SessionUser) {
  const db = await getStoreDatabase();
  const row = await findOrderRow(db, key);
  if (!row || (actor.role === "customer" && actor.userId !== row.buyerId)) {
    throw notFound("Không tìm thấy đơn hàng.");
  }
  return asOrder(row, await readItems(db, row.id));
}

const nextStatuses: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["CONFIRMED", "SHIPPING", "CANCELLED"],
  AWAITING_PAYMENT: ["CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export async function updateOrderStatus(key: string, body: Record<string, unknown>, actor: SessionUser) {
  const db = await getStoreDatabase();
  const row = await findOrderRow(db, key);
  if (!row) throw notFound("Không tìm thấy đơn hàng.");
  const order = asOrder(row, await readItems(db, row.id));
  let orderStatus = row.orderStatus;
  let paymentStatus = row.paymentStatus;
  const action = body.action ?? "UPDATE_STATUS";

  if (action === "CONFIRM_PAYMENT" || (action === "UPDATE_STATUS" && body.paymentStatus === "PAID")) {
    try {
      ({ orderStatus, paymentStatus } = confirmOrderPayment(order, actor));
    } catch (error) {
      if (error instanceof PaymentConfirmationAuthError || error instanceof PaymentConfirmationTransitionError) {
        throw new ApiError(error.statusCode, error.code, error.message);
      }
      throw error;
    }
  } else if (action !== "UPDATE_STATUS") {
    throw invalidInput("Thao tác đơn hàng không hợp lệ.");
  }
  if (body.orderStatus !== undefined) {
    if (!isOrderStatus(body.orderStatus)) throw invalidInput("Trạng thái đơn hàng không hợp lệ.");
    if (body.orderStatus !== orderStatus && !nextStatuses[orderStatus].includes(body.orderStatus)) {
      throw orderConflict("Không thể chuyển đơn sang trạng thái này.");
    }
    orderStatus = body.orderStatus;
  }
  if (body.paymentStatus !== undefined && body.paymentStatus !== "PAID") {
    if (!isPaymentStatus(body.paymentStatus)) throw invalidInput("Trạng thái thanh toán không hợp lệ.");
    if (action === "CONFIRM_PAYMENT") throw invalidInput("Thao tác xác nhận yêu cầu trạng thái đã thanh toán.");
    if (paymentStatus !== body.paymentStatus && !(paymentStatus === "PAID" && body.paymentStatus === "REFUNDED") &&
        !(paymentStatus === "AWAITING_PAYMENT" && body.paymentStatus === "FAILED")) {
      throw orderConflict("Không thể chuyển thanh toán sang trạng thái này.");
    }
    paymentStatus = body.paymentStatus;
  }
  if (action !== "CONFIRM_PAYMENT" && body.orderStatus === undefined && body.paymentStatus === undefined) {
    throw invalidInput("Chưa chọn trạng thái cần cập nhật.");
  }
  return db.transaction(async (tx) => {
    const updated = await tx.query<OrderRow>(
      `UPDATE orders SET order_status = $1, payment_status = $2, updated_at = NOW()
       WHERE id = $3 AND order_status = $4 AND payment_status = $5 RETURNING ${orderFields}`,
      [orderStatus, paymentStatus, row.id, row.orderStatus, row.paymentStatus]
    );
    if (!updated.rows[0]) throw orderConflict("Đơn hàng vừa thay đổi. Vui lòng tải lại.");
    if (orderStatus === "CANCELLED") await releaseStock(tx, "orders", row.id);
    return asOrder(updated.rows[0], order.items);
  });
}
