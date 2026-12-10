import { ApiError } from "@/lib/api/http";
import type { DbExecutor } from "@/lib/db/client";
import type { ProductVariant } from "@/types/product";

type StockLine = { productId: string; unit: string; quantity: number; unitPrice: number };
type StockRow = {
  stock: number; price: number; unit: string | null; default_unit: string | null;
  is_active: boolean; variants: ProductVariant[];
};
type OrderTable = "orders" | "store_orders";

const conflict = (message: string) => new ApiError(409, "INVENTORY_CONFLICT", message);

async function changeStock(tx: DbExecutor, lines: StockLine[], direction: -1 | 1) {
  // Lock products in one order, even when two carts list them in reverse.
  const productIds = [...new Set(lines.map(line => line.productId))].sort();
  for (const id of productIds) {
    const result = await tx.query<StockRow>(
      "SELECT stock, price, unit, default_unit, is_active, variants FROM products WHERE id = $1 FOR UPDATE",
      [id]
    );
    const row = result.rows[0];
    if (!row || (direction === -1 && !row.is_active)) {
      throw conflict("Sản phẩm không còn khả dụng. Vui lòng kiểm tra lại đơn.");
    }
    const variants = row.variants.map(v => ({ ...v, stock: v.stock ?? row.stock }));
    let stock = row.stock;
    let soldChange = 0;
    const defaultUnit = row.default_unit ?? variants[0]?.unit ?? row.unit ?? "default";
    for (const line of lines.filter(line => line.productId === id)) {
      const variant = variants.find(v => v.unit === line.unit);
      if (variants.length && !variant) throw conflict("Đơn vị bán đã thay đổi.");
      if (!variants.length && line.unit !== defaultUnit) throw conflict("Đơn vị bán đã thay đổi.");
      if (direction === -1 && line.unitPrice !== (variant?.price ?? row.price)) {
        throw conflict("Giá sản phẩm đã thay đổi. Vui lòng kiểm tra lại giỏ hàng.");
      }
      const remaining = (variant?.stock ?? stock) + direction * line.quantity;
      if (remaining < 0) throw conflict("Đơn vị bán đã hết hoặc không đủ số lượng.");
      if (variant) variant.stock = remaining;
      if (!variant || variant.unit === defaultUnit) stock = remaining;
      soldChange -= direction * line.quantity;
    }
    await tx.query(
      `UPDATE products SET variants = $2::jsonb, stock = $3, total_stock = $3,
       sold_count = GREATEST(0, sold_count + $4::integer), updated_at = NOW() WHERE id = $1`,
      [id, JSON.stringify(variants), stock, soldChange]
    );
  }
}

export async function reserveStock(tx: DbExecutor, table: OrderTable, id: string, items: StockLine[]) {
  const lines = items.map(({ productId, unit, quantity, unitPrice }) => ({ productId, unit, quantity, unitPrice }));
  await changeStock(tx, lines, -1);
  await tx.query("INSERT INTO order_stock_reservations (order_table, order_id, lines) VALUES ($1,$2,$3::jsonb)",
    [table, id, JSON.stringify(lines)]);
}

export async function releaseStock(tx: DbExecutor, table: OrderTable, id: string) {
  const result = await tx.query<{ lines: StockLine[] }>(
    "DELETE FROM order_stock_reservations WHERE order_table = $1 AND order_id = $2 RETURNING lines",
    [table, id]
  );
  if (result.rows[0]) await changeStock(tx, result.rows[0].lines, 1);
}
