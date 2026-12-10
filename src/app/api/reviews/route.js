import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import {
  listReviewsRepo,
  createReviewRepo,
  markReviewHelpfulRepo,
} from "@/lib/dataStore";
import { ensurePostgresSchema, hasPostgresConfig, mapPgStoreOrderRow } from "@/lib/postgres";
import { currentUser } from "@/lib/auth";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";

const ORDERS_FILE = path.join(process.cwd(), ".data", "orders.json");

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function normalizeCode(code) {
  return String(code || "").trim().replace(/^#/, "").toUpperCase();
}

function orderHasProduct(order, productId, productSlug) {
  if (!order || !Array.isArray(order.items)) return false;
  return order.items.some((item) => {
    const p = item?.product || {};
    const itemPid = String(p.id || item?.productId || "");
    const itemSlug = String(p.slug || item?.productSlug || "");
    return Boolean(
      (productId && itemPid && itemPid === String(productId)) ||
        (productSlug && itemSlug && itemSlug === String(productSlug))
    );
  });
}

async function loadOrdersForReviewVerification() {
  const combined = [...INITIAL_GROCERY_ORDERS];

  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      combined.unshift(...parsed);
    }
  } catch {}

  if (hasPostgresConfig()) {
    try {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        "SELECT * FROM store_orders WHERE order_status <> 'cancelled'"
      );
      if (rows.length > 0) {
        combined.unshift(...rows.map(mapPgStoreOrderRow));
      }
      // Also inspect commerce PG orders/order_items if initialized
      try {
        const pgOrders = await pool.query(
          `SELECT o.id, o.order_code AS code, o.order_status, o.phone,
                  oi.product_id, oi.product_slug
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id
           WHERE o.order_status <> 'cancelled'`
        );
        for (const r of pgOrders.rows) {
          combined.unshift({
            id: r.id,
            code: r.code,
            orderStatus: r.order_status,
            recipientInfo: { recipientPhone: r.phone, senderPhone: r.phone },
            items: [{ productId: r.product_id, productSlug: r.product_slug }],
          });
        }
      } catch {}
    } catch {}
  }

  return combined;
}

async function findVerifiedPurchaseOrder({
  productId,
  productSlug,
  authorEmail,
  buyerPhone,
  orderCode,
}) {
  const actor = await currentUser().catch(() => null);
  const emailsToMatch = [authorEmail, actor?.email]
    .map((e) => String(e || "").trim().toLowerCase())
    .filter(Boolean);
  const phonesToMatch = [buyerPhone, actor?.phone]
    .map(normalizePhone)
    .filter(Boolean);
  const cleanOrderCode = normalizeCode(orderCode);

  if (emailsToMatch.length === 0 && phonesToMatch.length === 0 && !cleanOrderCode) {
    return null;
  }

  const orders = await loadOrdersForReviewVerification();
  return (
    orders.find((ord) => {
      if (!ord || ord.orderStatus === "cancelled") return false;
      if (!orderHasProduct(ord, productId, productSlug)) return false;

      if (cleanOrderCode && normalizeCode(ord.code) === cleanOrderCode) {
        return true;
      }

      const senderEmail = String(ord.recipientInfo?.senderEmail || "")
        .trim()
        .toLowerCase();
      if (senderEmail && emailsToMatch.includes(senderEmail)) {
        return true;
      }

      const ordPhones = [
        normalizePhone(ord.recipientInfo?.senderPhone),
        normalizePhone(ord.recipientInfo?.recipientPhone),
      ].filter(Boolean);
      if (ordPhones.some((p) => phonesToMatch.includes(p))) {
        return true;
      }

      return false;
    }) || null
  );
}

function computeSummary(reviews) {
  const totalReviews = reviews.length;
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of reviews) {
    const stars = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
    distribution[stars] = (distribution[stars] || 0) + 1;
    sum += stars;
  }

  const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 5.0;
  return { averageRating, totalReviews, distribution };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId") || undefined;
    const productSlug = searchParams.get("productSlug") || undefined;
    const limit = Number(searchParams.get("limit") || 0);

    const { data, source } = await listReviewsRepo({ productId, productSlug });
    const summary = computeSummary(data);
    const sliced = limit > 0 ? data.slice(0, limit) : data;

    return NextResponse.json({
      success: true,
      data: sliced,
      summary,
      source,
    });
  } catch (error) {
    console.error("GET /api/reviews error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      productId,
      productSlug,
      productName,
      authorName,
      authorEmail,
      buyerPhone,
      orderCode,
      rating,
      comment,
    } = body;

    if (!productId && !productSlug) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin sản phẩm cần đánh giá." },
        { status: 400 }
      );
    }
    if (!authorName || !authorName.trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên của bạn." },
        { status: 400 }
      );
    }
    if (!comment || comment.trim().length < 5) {
      return NextResponse.json(
        { success: false, message: "Nội dung đánh giá phải có ít nhất 5 ký tự." },
        { status: 400 }
      );
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return NextResponse.json(
        { success: false, message: "Số sao đánh giá phải từ 1 đến 5." },
        { status: 400 }
      );
    }

    const verifiedOrder = await findVerifiedPurchaseOrder({
      productId,
      productSlug,
      authorEmail,
      buyerPhone,
      orderCode,
    });

    if (!verifiedOrder) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Chỉ khách hàng đã mua sản phẩm này (đơn hàng không bị hủy) mới có thể gửi đánh giá.",
        },
        { status: 403 }
      );
    }

    const { data: created, source } = await createReviewRepo({
      productId: productId || productSlug,
      productSlug: productSlug || productId,
      productName,
      authorName,
      authorEmail: authorEmail || verifiedOrder.recipientInfo?.senderEmail || "",
      rating: numericRating,
      comment,
      isVerifiedPurchase: true,
    });

    const { data: allForProduct } = await listReviewsRepo({
      productId: created.productId,
      productSlug: created.productSlug,
    });
    const summary = computeSummary(allForProduct);

    return NextResponse.json(
      {
        success: true,
        message: "Cảm ơn bạn đã gửi đánh giá sản phẩm!",
        data: created,
        summary,
        source,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reviews error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Không thể lưu đánh giá." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu ID đánh giá." }, { status: 400 });
    }
    const res = await markReviewHelpfulRepo(id);
    if (!res) {
      return NextResponse.json({ success: false, message: "Không tìm thấy đánh giá." }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: res.data, source: res.source });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
