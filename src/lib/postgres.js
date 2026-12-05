import { Pool } from "pg";
import { DEFAULT_VOUCHERS } from "@/data/voucherData";
import { DEFAULT_REVIEWS } from "@/data/reviewData";

let cachedPool = global.__pgPool;
let initializedPromise = global.__pgInitPromise || null;

export function hasPostgresConfig() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export function getPostgresPool() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) return null;

  if (!cachedPool) {
    cachedPool = new Pool({
      connectionString,
      ssl:
        process.env.PGSSLMODE === "disable" || connectionString.includes("localhost")
          ? false
          : { rejectUnauthorized: false },
      max: 10,
    });
    global.__pgPool = cachedPool;
  }

  return cachedPool;
}

export async function ensurePostgresSchema() {
  const pool = getPostgresPool();
  if (!pool) return null;

  if (!initializedPromise) {
    initializedPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS vouchers (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(50) UNIQUE NOT NULL,
          name VARCHAR(255) NOT NULL,
          type VARCHAR(20) NOT NULL CHECK (type IN ('percent', 'fixed', 'freeship')),
          value INTEGER NOT NULL DEFAULT 0,
          max_discount INTEGER NOT NULL DEFAULT 0,
          min_order INTEGER NOT NULL DEFAULT 0,
          usage_limit INTEGER NOT NULL DEFAULT 100,
          used_count INTEGER NOT NULL DEFAULT 0,
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          description TEXT DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS reviews (
          id VARCHAR(64) PRIMARY KEY,
          product_id VARCHAR(64) NOT NULL,
          product_slug VARCHAR(255) NOT NULL,
          product_name VARCHAR(255) DEFAULT '',
          author_name VARCHAR(150) NOT NULL,
          author_email VARCHAR(200) DEFAULT '',
          rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
          comment TEXT NOT NULL,
          is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
          helpful_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      const { rows: vcCount } = await pool.query("SELECT COUNT(*)::int AS cnt FROM vouchers");
      if ((vcCount[0]?.cnt || 0) === 0) {
        for (const v of DEFAULT_VOUCHERS) {
          await pool.query(
            `INSERT INTO vouchers (id, code, name, type, value, max_discount, min_order, usage_limit, used_count, start_date, end_date, is_active, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
             ON CONFLICT (code) DO NOTHING`,
            [
              v.id,
              v.code,
              v.name,
              v.type,
              v.value,
              v.maxDiscount,
              v.minOrder,
              v.usageLimit,
              v.usedCount,
              v.startDate,
              v.endDate,
              v.isActive,
              v.description || "",
            ]
          );
        }
      }

      const { rows: revCount } = await pool.query("SELECT COUNT(*)::int AS cnt FROM reviews");
      if ((revCount[0]?.cnt || 0) === 0) {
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
      }
    })().catch((err) => {
      initializedPromise = null;
      throw err;
    });

    global.__pgInitPromise = initializedPromise;
  }

  await initializedPromise;
  return pool;
}

export function mapPgVoucherRow(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    value: Number(row.value),
    maxDiscount: Number(row.max_discount),
    minOrder: Number(row.min_order),
    usageLimit: Number(row.usage_limit),
    usedCount: Number(row.used_count),
    startDate:
      row.start_date instanceof Date
        ? row.start_date.toISOString().slice(0, 10)
        : String(row.start_date).slice(0, 10),
    endDate:
      row.end_date instanceof Date
        ? row.end_date.toISOString().slice(0, 10)
        : String(row.end_date).slice(0, 10),
    isActive: Boolean(row.is_active),
    description: row.description || "",
  };
}

export function mapPgReviewRow(row) {
  return {
    id: row.id,
    productId: row.product_id,
    productSlug: row.product_slug,
    productName: row.product_name || "",
    authorName: row.author_name,
    authorEmail: row.author_email || "",
    rating: Number(row.rating),
    comment: row.comment,
    isVerifiedPurchase: Boolean(row.is_verified_purchase),
    helpfulCount: Number(row.helpful_count || 0),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
