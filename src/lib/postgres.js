import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { Pool } from "pg";
import { DEFAULT_VOUCHERS } from "@/data/voucherData";
import { DEFAULT_REVIEWS } from "@/data/reviewData";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";
import { hashPassword } from "@/lib/db/password.mjs";

let cachedPool = global.__pgPool;
let cachedConnStr = global.__pgConnStr || "";
let initializedPromise = global.__pgInitPromise || null;

export function hasPostgresConfig() {
  return Boolean((process.env.DATABASE_URL || process.env.POSTGRES_URL || "").trim());
}

export function getPostgresConnectionString() {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || "").trim();
}

export function getPostgresDisplayHost() {
  const uri = getPostgresConnectionString();
  if (!uri) return "";
  try {
    const parsed = new URL(uri);
    const dbName = parsed.pathname.replace(/^\//, "") || "postgres";
    return `${parsed.host}/${dbName}`;
  } catch {
    return "postgresql";
  }
}

export function getPostgresPool() {
  const connectionString = getPostgresConnectionString();
  if (!connectionString) return null;

  if (!cachedPool || cachedConnStr !== connectionString) {
    if (cachedPool) {
      const stalePool = cachedPool;
      void stalePool.end().catch(() => undefined);
    }
    cachedPool = new Pool({
      connectionString,
      ssl:
        process.env.PGSSLMODE === "disable" ||
        connectionString.includes("localhost") ||
        connectionString.includes("127.0.0.1") ||
        connectionString.includes("@db:")
          ? false
          : { rejectUnauthorized: false },
      max: 10,
    });
    cachedConnStr = connectionString;
    initializedPromise = null;
    global.__pgPool = cachedPool;
    global.__pgConnStr = cachedConnStr;
    global.__pgInitPromise = null;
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

      await pool.query(`
        CREATE TABLE IF NOT EXISTS store_accounts (
          id VARCHAR(64) PRIMARY KEY,
          name VARCHAR(200) NOT NULL,
          email VARCHAR(200) UNIQUE NOT NULL,
          phone VARCHAR(50) DEFAULT '',
          role VARCHAR(40) NOT NULL DEFAULT 'customer',
          address TEXT DEFAULT '',
          member_level VARCHAR(100) NOT NULL DEFAULT 'Thành viên Mới',
          points INTEGER NOT NULL DEFAULT 50,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS store_sessions (
          token_hash VARCHAR(64) PRIMARY KEY,
          user_id VARCHAR(64) NOT NULL REFERENCES store_accounts(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS store_orders (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) UNIQUE NOT NULL,
          order_status VARCHAR(40) NOT NULL DEFAULT 'pending',
          payment_status VARCHAR(40) NOT NULL DEFAULT 'pending',
          total INTEGER NOT NULL DEFAULT 0,
          payload JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

      const { rows: accCount } = await pool.query("SELECT COUNT(*)::int AS cnt FROM store_accounts");
      if (process.env.NODE_ENV !== "production" && (accCount[0]?.cnt || 0) === 0) {
        const adminHash = await hashPassword("admin");
        const custHash = await hashPassword("123");
        await pool.query(
          `INSERT INTO store_accounts (id, name, email, phone, role, address, member_level, points, password_hash)
           VALUES
             ($1, $2, $3, $4, $5, $6, $7, $8, $9),
             ($10, $11, $12, $13, $14, $15, $16, $17, $18)
           ON CONFLICT (email) DO NOTHING`,
          [
            "usr-admin",
            "Quản Trị Viên Bách Hóa Online",
            "admin@bachhoanhungoc.com",
            "0909123456",
            "admin",
            "Cửa Hàng Bách Hóa Online, TP. Mỹ Tho, Tiền Giang",
            "Kim Cương (Quản trị)",
            9999,
            adminHash,
            "usr-customer",
            "Nguyễn Văn Tuấn",
            "khachhang@bachhoanhungoc.com",
            "0908123456",
            "customer",
            "125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang",
            "Thành viên Thân Thiết",
            450,
            custHash,
          ]
        );
      }

      const { rows: ordCount } = await pool.query("SELECT COUNT(*)::int AS cnt FROM store_orders");
      if ((ordCount[0]?.cnt || 0) === 0) {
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

export function mapPgStoreAccountRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || "",
    role: row.role || "customer",
    address: row.address || "",
    memberLevel: row.member_level || "Thành viên Mới",
    points: Number(row.points || 0),
  };
}

export function mapPgStoreOrderRow(row) {
  const payload =
    row.payload && typeof row.payload === "object" ? row.payload : {};
  return {
    ...payload,
    id: payload.id || row.id,
    code: payload.code || row.code,
    orderStatus: payload.orderStatus || row.order_status,
    paymentStatus: payload.paymentStatus || row.payment_status,
    total: Number(payload.total ?? row.total ?? 0),
    createdAt:
      payload.createdAt ||
      (row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)),
  };
}

export async function startPgSession(userId) {
  const pool = await ensurePostgresSchema();
  if (!pool) return null;
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await pool.query(
    `INSERT INTO store_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, $3)`,
    [tokenHash, String(userId), expiresAt]
  );
  (await cookies()).set("nhungoc_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function findPgSessionUser(tokenHash) {
  if (!hasPostgresConfig()) return null;
  try {
    const pool = await ensurePostgresSchema();
    const { rows } = await pool.query(
      `SELECT a.id, a.email, a.name, a.phone, a.address, a.role
       FROM store_sessions s
       JOIN store_accounts a ON a.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      phone: row.phone || "",
      address: row.address || "",
      birthDate: null,
      role: row.role === "admin" || row.role === "ADMIN" ? "ADMIN" : "CUSTOMER",
    };
  } catch {
    return null;
  }
}

export async function revokePgSession(tokenHash) {
  if (!hasPostgresConfig()) return;
  try {
    const pool = await ensurePostgresSchema();
    await pool.query("DELETE FROM store_sessions WHERE token_hash = $1", [tokenHash]);
  } catch {}
}
