import { NextResponse } from "next/server";
import {
  listReviewsRepo,
  createReviewRepo,
  markReviewHelpfulRepo,
} from "@/lib/dataStore";
import Product from "@/models/Product";
import { connectToDatabase } from "@/lib/mongodb";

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
    const { productId, productSlug, productName, authorName, authorEmail, rating, comment, isVerifiedPurchase } = body;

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
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return NextResponse.json(
        { success: false, message: "Số sao đánh giá phải từ 1 đến 5." },
        { status: 400 }
      );
    }

    const { data: created, source } = await createReviewRepo({
      productId: productId || productSlug,
      productSlug: productSlug || productId,
      productName,
      authorName,
      authorEmail,
      rating: numericRating,
      comment,
      isVerifiedPurchase,
    });

    const { data: allForProduct } = await listReviewsRepo({
      productId: created.productId,
      productSlug: created.productSlug,
    });
    const summary = computeSummary(allForProduct);

    // Sync aggregate rating to MongoDB Product if connected
    if (process.env.MONGODB_URI) {
      try {
        await connectToDatabase();
        await Product.findOneAndUpdate(
          { $or: [{ slug: created.productSlug }, { id: created.productId }] },
          { rating: summary.averageRating, reviewsCount: summary.totalReviews }
        );
      } catch (e) {}
    }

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
