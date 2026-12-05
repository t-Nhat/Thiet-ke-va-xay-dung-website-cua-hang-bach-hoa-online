"use client";

import React from "react";
import Link from "next/link";
import { MessageSquare, CheckCircle2, ArrowRight } from "lucide-react";
import { StarRating } from "./StarRating";

export function HomeReviewsSection({ reviews = [] }) {
  if (!reviews || reviews.length === 0) return null;

  return (
    <section className="max-w-[1200px] mx-auto px-4 mt-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#1b7dae]" />
            Đánh Giá Nổi Bật Từ Khách Hàng
          </h2>
          <p className="text-xs text-gray-500">
            Cảm nhận thực tế từ người tiêu dùng mua sắm tại Cửa Hàng Bách Hóa Online
          </p>
        </div>
        <Link
          href="/collections/all"
          className="text-xs font-bold text-[#1b7dae] hover:underline flex items-center gap-1"
        >
          Xem tất cả sản phẩm <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {reviews.slice(0, 4).map((rev) => (
          <Link
            key={rev.id}
            href={`/products/${rev.productSlug || rev.productId}#reviews-section`}
            className="bg-white rounded-2xl border border-gray-100 hover:border-[#1b7dae]/40 p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <StarRating value={rev.rating} size="sm" />
                {rev.isVerifiedPurchase && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Đã mua
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-700 leading-relaxed line-clamp-3 italic">
                &quot;{rev.comment}&quot;
              </p>
            </div>

            <div className="pt-2 border-t border-gray-100 text-[11px]">
              <div className="font-bold text-gray-900">{rev.authorName}</div>
              {rev.productName && (
                <div className="text-[#1b7dae] font-semibold line-clamp-1 group-hover:underline mt-0.5">
                  SP: {rev.productName}
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
