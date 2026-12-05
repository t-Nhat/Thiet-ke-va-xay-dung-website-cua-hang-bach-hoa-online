"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  MessageSquare,
  ThumbsUp,
  CheckCircle2,
  Send,
  AlertCircle,
  Filter,
} from "lucide-react";
import { StarRating } from "./StarRating";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";

export function ReviewSection({ product, onSummaryChange }) {
  const { currentUser } = useAuth();
  const { orders } = useOrders();

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    averageRating: product?.rating || 5,
    totalReviews: 0,
    distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState("all");
  const [helpfulClicked, setHelpfulClicked] = useState([]);

  // Form states
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    if (currentUser) {
      if (!authorName) setAuthorName(currentUser.name || "");
      if (!authorEmail) setAuthorEmail(currentUser.email || "");
    }
  }, [currentUser]);

  const fetchReviews = async () => {
    if (!product?.id && !product?.slug) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (product.id) params.set("productId", product.id);
      if (product.slug) params.set("productSlug", product.slug);
      const res = await fetch(`/api/reviews?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setReviews(json.data || []);
        if (json.summary) {
          setSummary(json.summary);
          if (onSummaryChange) onSummaryChange(json.summary);
        }
      }
    } catch (e) {
      console.warn("Error fetching reviews:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [product?.id, product?.slug]);

  // Check if current customer has bought this product in a completed/existing order
  const hasPurchased = useMemo(() => {
    if (!currentUser && !authorEmail) return false;
    const emailToCheck = (authorEmail || currentUser?.email || "").trim().toLowerCase();
    return orders.some(
      (ord) =>
        ord.orderStatus !== "cancelled" &&
        ord.recipientInfo?.senderEmail?.toLowerCase() === emailToCheck &&
        ord.items?.some(
          (it) =>
            it.product?.id === product?.id || it.product?.slug === product?.slug
        )
    );
  }, [orders, currentUser, authorEmail, product]);

  const filteredReviews = useMemo(() => {
    if (starFilter === "all") return reviews;
    const target = Number(starFilter);
    return reviews.filter((r) => Math.round(Number(r.rating)) === target);
  }, [reviews, starFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormMsg({ type: "", text: "" });

    if (!authorName.trim()) {
      setFormMsg({ type: "error", text: "Vui lòng nhập họ tên của bạn." });
      return;
    }
    if (comment.trim().length < 5) {
      setFormMsg({ type: "error", text: "Nội dung bình luận tối thiểu 5 ký tự." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          productSlug: product.slug || product.id,
          productName: product.name,
          authorName: authorName.trim(),
          authorEmail: authorEmail.trim(),
          rating,
          comment: comment.trim(),
          isVerifiedPurchase: hasPurchased,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setReviews((prev) => [json.data, ...prev]);
        if (json.summary) {
          setSummary(json.summary);
          if (onSummaryChange) onSummaryChange(json.summary);
        }
        setComment("");
        setRating(5);
        setFormMsg({
          type: "success",
          text: "Đánh giá của bạn đã được đăng thành công!",
        });
      } else {
        setFormMsg({
          type: "error",
          text: json.message || "Không thể gửi đánh giá lúc này.",
        });
      }
    } catch (err) {
      setFormMsg({ type: "error", text: "Lỗi kết nối máy chủ." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId) => {
    if (helpfulClicked.includes(reviewId)) return;
    setHelpfulClicked((prev) => [...prev, reviewId]);
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, helpfulCount: (r.helpfulCount || 0) + 1 } : r
      )
    );
    try {
      await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reviewId }),
      });
    } catch {}
  };

  return (
    <section
      id="reviews-section"
      className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-xs mb-10 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#1b7dae]" />
            Đánh Giá & Bình Luận Sản Phẩm
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Chia sẻ trải nghiệm thực tế về sản phẩm {product?.name}
          </p>
        </div>
        <span className="text-xs font-bold text-[#1b7dae] bg-blue-50 px-3 py-1 rounded-full border border-blue-100 self-start sm:self-auto">
          {summary.totalReviews} lượt đánh giá
        </span>
      </div>

      {/* Rating Summary + Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-slate-50/70 rounded-2xl p-5 border border-gray-100">
        <div className="md:col-span-4 text-center md:border-r md:border-gray-200 md:pr-6 space-y-1.5">
          <div className="text-4xl font-black text-amber-500">
            {summary.totalReviews > 0 ? summary.averageRating : "5.0"}
            <span className="text-lg text-gray-400 font-bold"> / 5</span>
          </div>
          <StarRating value={summary.totalReviews > 0 ? summary.averageRating : 5} size="md" />
          <div className="text-xs text-gray-500 font-medium">
            Dựa trên <strong>{summary.totalReviews}</strong> nhận xét khách hàng
          </div>
        </div>

        <div className="md:col-span-8 space-y-2 text-xs">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.distribution?.[star] || 0;
            const pct =
              summary.totalReviews > 0
                ? Math.round((count / summary.totalReviews) * 100)
                : 0;
            return (
              <div key={star} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStarFilter(String(star))}
                  className="w-12 text-left font-bold text-gray-700 hover:text-[#1b7dae] cursor-pointer"
                >
                  {star} sao
                </button>
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-16 text-right text-gray-500 font-semibold">
                  {count} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Review Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="p-5 rounded-2xl border border-blue-100 bg-blue-50/30 space-y-4 text-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm text-gray-900">
            Viết đánh giá của bạn
          </h3>
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-700">Chấm điểm:</span>
            <StarRating
              value={rating}
              interactive
              onChange={setRating}
              size="lg"
              showLabel
            />
          </div>
        </div>

        {formMsg.text && (
          <div
            className={`p-3 rounded-xl border flex items-center gap-2 font-semibold ${
              formMsg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {formMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{formMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-gray-700 mb-1">Họ và tên *</label>
            <input
              type="text"
              required
              placeholder="Ví dụ: Nguyễn Văn An"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:border-[#1b7dae]"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-700 mb-1">
              Email (tùy chọn)
            </label>
            <input
              type="email"
              placeholder="example@gmail.com"
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:border-[#1b7dae]"
            />
          </div>
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">
            Nhận xét chi tiết *
          </label>
          <textarea
            rows={3}
            required
            placeholder="Chất lượng sản phẩm, hạn sử dụng, đóng gói, tốc độ giao hàng..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full p-3 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:border-[#1b7dae]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? "Đang gửi đánh giá..." : "Gửi Đánh Giá"}
          </button>
        </div>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-gray-500 font-semibold flex items-center gap-1 mr-1">
          <Filter className="w-3.5 h-3.5" /> Lọc:
        </span>
        {[
          { id: "all", label: `Tất cả (${summary.totalReviews})` },
          { id: "5", label: `5 sao (${summary.distribution?.[5] || 0})` },
          { id: "4", label: `4 sao (${summary.distribution?.[4] || 0})` },
          { id: "3", label: `3 sao (${summary.distribution?.[3] || 0})` },
          { id: "2", label: `2 sao (${summary.distribution?.[2] || 0})` },
          { id: "1", label: `1 sao (${summary.distribution?.[1] || 0})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStarFilter(f.id)}
            className={`px-3 py-1 rounded-full font-bold transition-colors cursor-pointer border ${
              starFilter === f.id
                ? "bg-[#1b7dae] text-white border-[#1b7dae]"
                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="text-center py-8 text-xs text-gray-400">
          Đang tải danh sách đánh giá...
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="text-center py-8 bg-gray-50 rounded-2xl text-xs text-gray-500">
          Chưa có đánh giá nào ở mức sao này. Hãy là người đầu tiên chia sẻ cảm nhận!
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {filteredReviews.map((rev) => {
            const initials = rev.authorName
              ? rev.authorName.trim().slice(0, 2).toUpperCase()
              : "KH";
            const alreadyVoted = helpfulClicked.includes(rev.id);

            return (
              <div key={rev.id} className="py-4 flex items-start gap-3.5 text-xs">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#1b7dae] to-[#0284c7] text-white flex items-center justify-center font-bold shrink-0">
                  {initials}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-gray-900 text-sm">{rev.authorName}</strong>
                    {rev.isVerifiedPurchase && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Đã mua hàng
                      </span>
                    )}
                    <span className="text-[11px] text-gray-400 ml-auto">
                      {rev.createdAt
                        ? new Date(rev.createdAt).toLocaleDateString("vi-VN")
                        : ""}
                    </span>
                  </div>

                  <StarRating value={rev.rating} size="sm" />

                  <p className="text-gray-700 leading-relaxed text-xs sm:text-sm">
                    {rev.comment}
                  </p>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleHelpful(rev.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                        alreadyVoted
                          ? "bg-blue-50 border-blue-200 text-[#1b7dae]"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      Hữu ích ({rev.helpfulCount || 0})
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
