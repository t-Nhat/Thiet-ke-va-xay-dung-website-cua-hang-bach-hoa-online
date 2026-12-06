import fs from "fs/promises";
import path from "path";
import { DEFAULT_VOUCHERS } from "@/data/voucherData";
import { DEFAULT_REVIEWS } from "@/data/reviewData";
import {
  hasPostgresConfig,
  ensurePostgresSchema,
  mapPgVoucherRow,
  mapPgReviewRow,
} from "@/lib/postgres";
import { connectToDatabase } from "@/lib/mongodb";
import Voucher from "@/models/Voucher";
import Review from "@/models/Review";

const DATA_DIR = path.join(process.cwd(), ".data");
const VOUCHERS_FILE = path.join(DATA_DIR, "vouchers.json");
const REVIEWS_FILE = path.join(DATA_DIR, "reviews.json");

async function readJsonStore(filePath, defaultItems) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // initialize if missing
  }
  await writeJsonStore(filePath, defaultItems);
  return [...defaultItems];
}

async function writeJsonStore(filePath, items) {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // ignore read-only fs errors in serverless environments
  }
}

export function evaluateVoucher(voucher, orderTotal) {
  const total = Number(orderTotal) || 0;
  if (!voucher) {
    return {
      valid: false,
      voucher: null,
      discount: 0,
      finalTotal: total,
      reason: "NOT_FOUND",
      message: "Mã giảm giá không tồn tại.",
    };
  }
  if (!voucher.isActive) {
    return {
      valid: false,
      voucher,
      discount: 0,
      finalTotal: total,
      reason: "INACTIVE",
      message: "Mã giảm giá đã ngừng hoạt động.",
    };
  }
  if ((voucher.usedCount ?? 0) >= (voucher.usageLimit ?? 999999)) {
    return {
      valid: false,
      voucher,
      discount: 0,
      finalTotal: total,
      reason: "USAGE_LIMIT",
      message: "Mã giảm giá đã hết lượt sử dụng.",
    };
  }

  const now = new Date();
  const startStr = String(voucher.startDate || "2026-01-01").slice(0, 10);
  const endStr = String(voucher.endDate || "2026-12-31").slice(0, 10);
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T23:59:59`);
  if (now < start || now > end) {
    return {
      valid: false,
      voucher,
      discount: 0,
      finalTotal: total,
      reason: "EXPIRED",
      message: "Mã giảm giá đã hết hạn hoặc chưa tới thời gian áp dụng.",
    };
  }

  if (total < (voucher.minOrder || 0)) {
    const fmt = new Intl.NumberFormat("vi-VN").format(voucher.minOrder) + "₫";
    return {
      valid: false,
      voucher,
      discount: 0,
      finalTotal: total,
      reason: "MIN_ORDER",
      message: `Đơn hàng tối thiểu ${fmt} để sử dụng mã này.`,
    };
  }

  let discount = 0;
  if (voucher.type === "percent") {
    discount = Math.round(total * ((voucher.value || 0) / 100));
    if (voucher.maxDiscount && discount > voucher.maxDiscount) {
      discount = voucher.maxDiscount;
    }
  } else if (voucher.type === "fixed") {
    discount = Math.min(total, voucher.value || 0);
  } else if (voucher.type === "freeship") {
    discount = 0;
  }

  const finalTotal = Math.max(0, total - discount);
  return {
    valid: true,
    voucher,
    discount,
    finalTotal,
    isFreeship: voucher.type === "freeship",
    reason: "VALID",
    message:
      voucher.type === "freeship"
        ? "Áp dụng thành công: Miễn phí giao hàng!"
        : `Áp dụng thành công: Giảm ${new Intl.NumberFormat("vi-VN").format(discount)}₫`,
  };
}

// ======================= VOUCHERS REPOSITORY =======================

export async function listVouchersRepo() {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        "SELECT * FROM vouchers ORDER BY created_at DESC, id ASC"
      );
      return { data: rows.map(mapPgVoucherRow), source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL listVouchers fallback:", e.message);
    }
  }

  if (process.env.MONGODB_URI) {
    try {
      await connectToDatabase();
      const docs = await Voucher.find().sort({ createdAt: -1 });
      if (docs.length === 0) {
        await Voucher.insertMany(DEFAULT_VOUCHERS);
        return { data: DEFAULT_VOUCHERS, source: "mongodb" };
      }
      return {
        data: docs.map((d) => ({ ...d.toObject(), id: d.id || d._id.toString() })),
        source: "mongodb",
      };
    } catch (e) {
      console.warn("MongoDB listVouchers fallback:", e.message);
    }
  }

  const data = await readJsonStore(VOUCHERS_FILE, DEFAULT_VOUCHERS);
  return { data, source: "postgres_fallback_store" };
}

export async function findVoucherByCodeRepo(code) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) return { voucher: null, source: "none" };

  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        "SELECT * FROM vouchers WHERE UPPER(code) = $1 LIMIT 1",
        [cleanCode]
      );
      return {
        voucher: rows[0] ? mapPgVoucherRow(rows[0]) : null,
        source: "postgresql",
      };
    } catch (e) {
      console.warn("PostgreSQL findVoucherByCode fallback:", e.message);
    }
  }

  const { data, source } = await listVouchersRepo();
  const voucher = data.find((v) => v.code?.toUpperCase() === cleanCode) || null;
  return { voucher, source };
}

export async function createVoucherRepo(payload) {
  const cleanCode = String(payload.code || "").trim().toUpperCase();
  const voucher = {
    id: payload.id || `vc-${Date.now()}`,
    code: cleanCode,
    name: payload.name,
    type: payload.type || "percent",
    value: Number(payload.value || 0),
    maxDiscount: Number(payload.maxDiscount || 0),
    minOrder: Number(payload.minOrder || 0),
    usageLimit: Number(payload.usageLimit || 100),
    usedCount: Number(payload.usedCount || 0),
    startDate: payload.startDate,
    endDate: payload.endDate,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    description: payload.description || "",
  };

  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        `INSERT INTO vouchers (id, code, name, type, value, max_discount, min_order, usage_limit, used_count, start_date, end_date, is_active, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          voucher.id,
          voucher.code,
          voucher.name,
          voucher.type,
          voucher.value,
          voucher.maxDiscount,
          voucher.minOrder,
          voucher.usageLimit,
          voucher.usedCount,
          voucher.startDate,
          voucher.endDate,
          voucher.isActive,
          voucher.description,
        ]
      );
      return { data: mapPgVoucherRow(rows[0]), source: "postgresql" };
    } catch (e) {
      if (e.code === "23505") throw new Error("Mã voucher đã tồn tại.");
      console.warn("PostgreSQL createVoucher fallback:", e.message);
    }
  }

  if (process.env.MONGODB_URI) {
    try {
      await connectToDatabase();
      const created = await Voucher.create(voucher);
      return { data: { ...created.toObject(), id: created.id || created._id.toString() }, source: "mongodb" };
    } catch (e) {
      console.warn("MongoDB createVoucher fallback:", e.message);
    }
  }

  const list = await readJsonStore(VOUCHERS_FILE, DEFAULT_VOUCHERS);
  if (list.some((v) => v.code?.toUpperCase() === cleanCode)) {
    throw new Error("Mã voucher đã tồn tại.");
  }
  const updated = [voucher, ...list];
  await writeJsonStore(VOUCHERS_FILE, updated);
  return { data: voucher, source: "postgres_fallback_store" };
}

export async function updateVoucherRepo(id, updates) {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows: existing } = await pool.query("SELECT * FROM vouchers WHERE id = $1", [id]);
      if (!existing[0]) return null;
      const cur = mapPgVoucherRow(existing[0]);
      const next = { ...cur, ...updates };
      if (updates.incrementUsage) next.usedCount = cur.usedCount + 1;

      const { rows } = await pool.query(
        `UPDATE vouchers
         SET code=$2, name=$3, type=$4, value=$5, max_discount=$6, min_order=$7,
             usage_limit=$8, used_count=$9, start_date=$10, end_date=$11, is_active=$12, description=$13
         WHERE id=$1
         RETURNING *`,
        [
          id,
          next.code.trim().toUpperCase(),
          next.name,
          next.type,
          Number(next.value || 0),
          Number(next.maxDiscount || 0),
          Number(next.minOrder || 0),
          Number(next.usageLimit || 100),
          Number(next.usedCount || 0),
          next.startDate,
          next.endDate,
          Boolean(next.isActive),
          next.description || "",
        ]
      );
      return { data: mapPgVoucherRow(rows[0]), source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL updateVoucher fallback:", e.message);
    }
  }

  const list = await readJsonStore(VOUCHERS_FILE, DEFAULT_VOUCHERS);
  let target = null;
  const updated = list.map((v) => {
    if (v.id === id || v.code?.toUpperCase() === String(id).toUpperCase()) {
      const { incrementUsage, ...rest } = updates;
      target = {
        ...v,
        ...rest,
        code: rest.code ? rest.code.trim().toUpperCase() : v.code,
        usedCount: incrementUsage ? (v.usedCount || 0) + 1 : rest.usedCount ?? v.usedCount,
      };
      return target;
    }
    return v;
  });
  if (!target) return null;
  await writeJsonStore(VOUCHERS_FILE, updated);
  return { data: target, source: "postgres_fallback_store" };
}

export async function deleteVoucherRepo(id) {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      await pool.query("DELETE FROM vouchers WHERE id = $1", [id]);
      return { success: true, source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL deleteVoucher fallback:", e.message);
    }
  }

  const list = await readJsonStore(VOUCHERS_FILE, DEFAULT_VOUCHERS);
  const filtered = list.filter((v) => v.id !== id);
  await writeJsonStore(VOUCHERS_FILE, filtered);
  return { success: true, source: "postgres_fallback_store" };
}

export async function resetVouchersRepo() {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      await pool.query("DELETE FROM vouchers");
      for (const v of DEFAULT_VOUCHERS) {
        await pool.query(
          `INSERT INTO vouchers (id, code, name, type, value, max_discount, min_order, usage_limit, used_count, start_date, end_date, is_active, description)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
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
      return { data: DEFAULT_VOUCHERS, source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL resetVouchers fallback:", e.message);
    }
  }
  await writeJsonStore(VOUCHERS_FILE, DEFAULT_VOUCHERS);
  return { data: DEFAULT_VOUCHERS, source: "postgres_fallback_store" };
}

// ======================= REVIEWS REPOSITORY =======================

export async function listReviewsRepo({ productId, productSlug } = {}) {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      let query = "SELECT * FROM reviews";
      const params = [];
      if (productId && productSlug) {
        query += " WHERE product_id = $1 OR product_slug = $2";
        params.push(productId, productSlug);
      } else if (productId) {
        query += " WHERE product_id = $1";
        params.push(productId);
      } else if (productSlug) {
        query += " WHERE product_slug = $1";
        params.push(productSlug);
      }
      query += " ORDER BY created_at DESC";
      const { rows } = await pool.query(query, params);
      return { data: rows.map(mapPgReviewRow), source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL listReviews fallback:", e.message);
    }
  }

  if (process.env.MONGODB_URI) {
    try {
      await connectToDatabase();
      const filter = {};
      if (productId && productSlug) filter.$or = [{ productId }, { productSlug }];
      else if (productId) filter.productId = productId;
      else if (productSlug) filter.productSlug = productSlug;

      const docs = await Review.find(filter).sort({ createdAt: -1 });
      if (docs.length === 0 && !productId && !productSlug) {
        await Review.insertMany(DEFAULT_REVIEWS);
        return { data: DEFAULT_REVIEWS, source: "mongodb" };
      }
      return {
        data: docs.map((d) => ({ ...d.toObject(), id: d.id || d._id.toString() })),
        source: "mongodb",
      };
    } catch (e) {
      console.warn("MongoDB listReviews fallback:", e.message);
    }
  }

  const all = await readJsonStore(REVIEWS_FILE, DEFAULT_REVIEWS);
  const filtered = all.filter((r) => {
    if (productId && productSlug) return r.productId === productId || r.productSlug === productSlug;
    if (productId) return r.productId === productId;
    if (productSlug) return r.productSlug === productSlug;
    return true;
  });
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return { data: filtered, source: "postgres_fallback_store" };
}

export async function createReviewRepo(payload) {
  const newReview = {
    id: `rev-${Date.now()}`,
    productId: String(payload.productId || ""),
    productSlug: String(payload.productSlug || payload.productId || ""),
    productName: String(payload.productName || ""),
    authorName: String(payload.authorName || "").trim(),
    authorEmail: String(payload.authorEmail || "").trim(),
    rating: Math.max(1, Math.min(5, Math.round(Number(payload.rating) || 5))),
    comment: String(payload.comment || "").trim(),
    isVerifiedPurchase: Boolean(payload.isVerifiedPurchase),
    helpfulCount: 0,
    createdAt: new Date().toISOString(),
  };

  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        `INSERT INTO reviews (id, product_id, product_slug, product_name, author_name, author_email, rating, comment, is_verified_purchase, helpful_count, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING *`,
        [
          newReview.id,
          newReview.productId,
          newReview.productSlug,
          newReview.productName,
          newReview.authorName,
          newReview.authorEmail,
          newReview.rating,
          newReview.comment,
          newReview.isVerifiedPurchase,
          newReview.helpfulCount,
          newReview.createdAt,
        ]
      );
      return { data: mapPgReviewRow(rows[0]), source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL createReview fallback:", e.message);
    }
  }

  if (process.env.MONGODB_URI) {
    try {
      await connectToDatabase();
      const created = await Review.create(newReview);
      return {
        data: { ...created.toObject(), id: created.id || created._id.toString() },
        source: "mongodb",
      };
    } catch (e) {
      console.warn("MongoDB createReview fallback:", e.message);
    }
  }

  const all = await readJsonStore(REVIEWS_FILE, DEFAULT_REVIEWS);
  const updated = [newReview, ...all];
  await writeJsonStore(REVIEWS_FILE, updated);
  return { data: newReview, source: "postgres_fallback_store" };
}

export async function markReviewHelpfulRepo(reviewId) {
  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        `UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = $1 RETURNING *`,
        [reviewId]
      );
      if (rows[0]) return { data: mapPgReviewRow(rows[0]), source: "postgresql" };
    } catch (e) {
      console.warn("PostgreSQL helpful review fallback:", e.message);
    }
  }

  const all = await readJsonStore(REVIEWS_FILE, DEFAULT_REVIEWS);
  let target = null;
  const updated = all.map((r) => {
    if (r.id === reviewId) {
      target = { ...r, helpfulCount: (r.helpfulCount || 0) + 1 };
      return target;
    }
    return r;
  });
  if (!target) return null;
  await writeJsonStore(REVIEWS_FILE, updated);
  return { data: target, source: "postgres_fallback_store" };
}
