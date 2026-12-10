import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiResponse, invalidInput, readJsonObject, requireSession, requireStaff } from "@/lib/api/http";
import { createOrder, listOrders } from "@/lib/orders/repository";
import { canAccessStoreOrder, requireCustomerOrderSession, requireOrderSession } from "@/lib/orders/session";
import { ensurePostgresSchema, hasPostgresConfig, mapPgStoreOrderRow } from "@/lib/postgres";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";
import { evaluateVoucher, findVoucherByCodeRepo } from "@/lib/dataStore";
import { groceryDeliveryFee, isGroceryDeliveryMethod } from "@/lib/constants/grocery-delivery";

const ORDERS_FILE = path.join(process.cwd(), ".data", "orders.json");

async function readLocalOrders(): Promise<Record<string, unknown>[]> {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [...INITIAL_GROCERY_ORDERS];
}

async function writeLocalOrders(items: Record<string, unknown>[]) {
  try {
    await fs.mkdir(path.dirname(ORDERS_FILE), { recursive: true });
    await fs.writeFile(ORDERS_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {}
}

function matchesCodeAndPhone(
  order: Record<string, unknown>,
  code: string | null,
  phone: string | null
) {
  if (code && String(order.code || "").toUpperCase() !== code.trim().toUpperCase()) {
    return false;
  }
  if (phone) {
    const cleanPhone = phone.replace(/\D/g, "");
    const info = (order.recipientInfo || {}) as {
      recipientPhone?: unknown;
      senderPhone?: unknown;
    };
    return (
      String(info.recipientPhone || "").includes(cleanPhone) ||
      String(info.senderPhone || "").includes(cleanPhone)
    );
  }
  return true;
}

export function GET(request: Request) {
  return apiResponse(async () => {
    const { searchParams } = new URL(request.url);
    const isClientMode =
      searchParams.get("client") === "1" ||
      Boolean(searchParams.get("code")) ||
      Boolean(searchParams.get("phone"));

    // Quoc storefront / OrderContext / Order-tracking read flow (PostgreSQL or JSON fallback)
    if (isClientMode) {
      const actor = await requireSession(request);
      const code = searchParams.get("code");
      const phone = searchParams.get("phone");

      if (hasPostgresConfig()) {
        try {
          const pool = await ensurePostgresSchema();
          const { rows } = await pool.query(
            "SELECT * FROM store_orders ORDER BY created_at DESC"
          );
          const filtered = rows
            .map(mapPgStoreOrderRow)
            .filter((ord) => canAccessStoreOrder(ord, actor) && matchesCodeAndPhone(ord, code, phone));
          return NextResponse.json({ data: filtered, source: "postgresql" });
        } catch (e) {
          console.warn("PostgreSQL GET /api/orders client fallback:", e);
        }
      }

      const local = (await readLocalOrders()).filter((ord) =>
        canAccessStoreOrder(ord, actor) && matchesCodeAndPhone(ord, code, phone)
      );
      return NextResponse.json({ data: local, source: "fallback_store" });
    }

    // Nhat PG Orders API flow (strict session / staff auth)
    const all = searchParams.get("all") === "true";
    const actor = await (all ? requireStaff(request) : requireOrderSession(request));
    return Response.json(await listOrders(actor, all), { headers: { "Cache-Control": "no-store" } });
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    const actor = await requireCustomerOrderSession(request);
    const body = await readJsonObject(request);

    // Quoc 2-Step QR Checkout order flow
    if (body && typeof body.recipientInfo === "object" && body.recipientInfo !== null) {
      let pricedBody = body;
      if (body.deliveryMethod !== undefined) {
        const { deliveryMethod, subtotal, voucherCode } = body;
        if (!isGroceryDeliveryMethod(deliveryMethod)) throw invalidInput("Phương thức giao hàng không hợp lệ.");
        if (typeof subtotal !== "number" || !Number.isSafeInteger(subtotal) || subtotal < 0) {
          throw invalidInput("Tiền hàng không hợp lệ.");
        }

        let discount = 0;
        let freeShippingVoucher = false;
        if (typeof voucherCode === "string" && voucherCode.trim()) {
          const { voucher } = await findVoucherByCodeRepo(voucherCode);
          const evaluation = evaluateVoucher(voucher, subtotal);
          if (!evaluation.valid) throw invalidInput(evaluation.message);
          discount = evaluation.discount;
          freeShippingVoucher = voucher.type === "freeship";
        }

        const shippingFee = groceryDeliveryFee(deliveryMethod, subtotal, freeShippingVoucher);
        const total = subtotal - discount + shippingFee;
        if (!Number.isSafeInteger(total) || total < 0 || total > 2_147_483_647) {
          throw invalidInput("Tổng thanh toán không hợp lệ.");
        }
        if (body.shippingFee !== shippingFee || body.total !== total) {
          throw invalidInput("Phí giao hàng hoặc tổng tiền đã thay đổi. Vui lòng kiểm tra lại đơn hàng.");
        }
        pricedBody = { ...body, discount, shippingFee, total };
      }

      const randomCodeNum = Math.floor(1000 + Math.random() * 9000);
      const code = (typeof body.code === "string" && body.code) || `TAPHOA-${randomCodeNum}`;
      const id = (typeof body.id === "string" && body.id) || `ord-${Date.now()}`;
      const createdAt =
        (typeof body.createdAt === "string" && body.createdAt) || new Date().toISOString();
      const created = { ...pricedBody, id, code, createdAt, customerId: actor.userId, orderStatus: "pending" };

      if (hasPostgresConfig()) {
        try {
          const pool = await ensurePostgresSchema();
          const { rows } = await pool.query(
            `INSERT INTO store_orders (id, code, order_status, payment_status, total, payload, created_at)
             VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
             RETURNING *`,
            [
              id,
              code,
              created.orderStatus,
              String(body.paymentStatus || "pending"),
              Number(pricedBody.total || 0),
              JSON.stringify(created),
              createdAt,
            ]
          );
          return NextResponse.json(
            {
              success: true,
              data: mapPgStoreOrderRow(rows[0]),
              source: "postgresql",
            },
            { status: 201 }
          );
        } catch (e) {
          console.error("Cannot save the order to PostgreSQL:", e);
          throw e;
        }
      }

      const existing = await readLocalOrders();
      await writeLocalOrders([created, ...existing]);
      return NextResponse.json({ success: true, data: created, source: "fallback_store" }, { status: 201 });
    }

    // Nhat PG Orders API flow
    const result = await createOrder(body, actor, request.headers.get("Idempotency-Key"));
    return Response.json(result.order, {
      status: result.replayed ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  });
}
