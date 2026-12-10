import { NextResponse } from "next/server";
import { adminAccessError } from "@/lib/auth";
import { resetVouchersRepo } from "@/lib/dataStore";
import { DEFAULT_REVIEWS } from "@/data/reviewData";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";
import { getDbExecutor, isPgConfigured } from "@/lib/db/client";
import { ensureDatabaseReady } from "@/lib/db/schema";
import { ensurePostgresSchema, hasPostgresConfig } from "@/lib/postgres";

export async function POST() {
  const denied = await adminAccessError();
  if (denied) return denied;
    if (
    process.env.NODE_ENV !== "development" ||
    process.env.ENABLE_DEMO_RESET !== "true"
  ) {
    return NextResponse.json(
      { success: false, error: "Chức năng khôi phục dữ liệu mẫu đã bị tắt." },
      { status: 403 }
    );
  }

  if (!hasPostgresConfig()) {
    return NextResponse.json(
      {
        success: false,
        error: "Chưa cấu hình DATABASE_URL cho PostgreSQL.",
        hint: "Vui lòng cấu hình DATABASE_URL trong file .env trước khi đồng bộ PostgreSQL.",
      },
      { status: 503 }
    );
  }

  try {
    const pool = await ensurePostgresSchema();

    // 1. Seed PG commerce products (if DATABASE_URL is configured)
    let productsCount = 0;
    if (isPgConfigured()) {
      const dbExec = getDbExecutor();
      await ensureDatabaseReady(dbExec);
      const { rows: prodRows } = await dbExec.query("SELECT COUNT(*)::int AS cnt FROM products");
      productsCount = Number(prodRows[0]?.cnt || 0);
    }

    // 2. Reset & seed Vouchers
    const voucherRes = await resetVouchersRepo();

    // 3. Reset & seed Reviews
    await pool.query("DELETE FROM reviews");
    for (const r of DEFAULT_REVIEWS) {
      await pool.query(
        `INSERT INTO reviews (id, product_id, product_slug, product_name, author_name, author_email, rating, comment, is_verified_purchase, helpful_count, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO NOTHING`,
        [
          r.id,
          r.productId,
          r.productSlug,
          r.productName || "",
          r.authorName,
          r.authorEmail || "",
          r.rating,
          r.comment,
          Boolean(r.isVerifiedPurchase),
          r.helpfulCount || 0,
          r.createdAt || new Date().toISOString(),
        ]
      );
    }

    // 4. Reset & seed Storefront Orders
    await pool.query("DELETE FROM store_orders");
    for (const ord of INITIAL_GROCERY_ORDERS) {
      await pool.query(
        `INSERT INTO store_orders (id, code, order_status, payment_status, total, payload, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (code) DO NOTHING`,
        [
          ord.id,
          ord.code,
          ord.orderStatus || "pending",
          ord.paymentStatus || "pending",
          Number(ord.total || 0),
          JSON.stringify(ord),
          ord.createdAt || new Date().toISOString(),
        ]
      );
    }

    const { rows: accRows } = await pool.query("SELECT COUNT(*)::int AS cnt FROM store_accounts");

    return NextResponse.json({
      success: true,
      message: "Khởi tạo dữ liệu mẫu PostgreSQL thành công!",
      stats: {
        productsCount,
        vouchersCount: voucherRes.data?.length || 0,
        reviewsCount: DEFAULT_REVIEWS.length,
        ordersCount: INITIAL_GROCERY_ORDERS.length,
        usersCount: Number(accRows[0]?.cnt || 0),
      },
    });
  } catch (error) {
    console.error("PostgreSQL Seed error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        hint: "Vui lòng kiểm tra lại kết nối PostgreSQL trong .env.",
      },
      { status: 500 }
    );
  }
}
