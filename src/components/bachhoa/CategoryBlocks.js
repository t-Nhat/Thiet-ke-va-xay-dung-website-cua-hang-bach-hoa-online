"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CATEGORY_CARDS } from "@/data/mockData";

const CATEGORY_QUERY_MAP = {
  "Gia vị tổng hợp": "Dầu ăn, nước chấm, gia vị",
  "Sữa các loại": "Sữa uống các loại",
  "Bánh kẹo các loại": "Bánh kẹo các loại",
  "Đồ uống các loại": "Đồ uống các loại",
};

const FALLBACK_CATEGORY_BLOCKS = CATEGORY_CARDS.map((card, idx) => ({
  id: `cat-block-${idx + 1}`,
  title: card.title,
  bgImage: card.bgImage,
  href: `/collections/all?category=${encodeURIComponent(
    CATEGORY_QUERY_MAP[card.title] || card.title
  )}`,
  subcategories: (card.subcategories || []).map((sub) => ({
    name: sub.name,
    href: `/search?query=${encodeURIComponent(sub.name)}`,
  })),
}));

export function CategoryBlocks({ blocks }) {
  const [items, setItems] = useState(
    blocks && blocks.length > 0 ? blocks : FALLBACK_CATEGORY_BLOCKS
  );

  useEffect(() => {
    if (blocks && blocks.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (active) setItems(blocks);
      });
      return () => {
        active = false;
      };
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.categoryBlocks?.length > 0) {
          setItems(json.data.categoryBlocks);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [blocks]);

  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
              Khối Ngành Hàng Chủ Lực
            </h2>
            <p className="text-xs text-gray-500">
              Khám phá nhóm sản phẩm thiết yếu được cập nhật trực tiếp từ hệ thống
            </p>
          </div>
          <Link
            href="/collections/all"
            className="text-xs font-bold text-[#1b7dae] hover:text-[#15638c] flex items-center gap-1"
          >
            Xem tất cả <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {items.map((card, idx) => (
            <div
              key={card.id || idx}
              className="rounded-2xl p-6 bg-cover bg-center shadow-xs hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between min-h-[280px] border border-gray-100"
              style={{ backgroundImage: `url(${card.bgImage})` }}
            >
              <div>
                <h3 className="text-lg font-extrabold text-[#3e4a5e] mb-4">
                  {card.title}
                </h3>

                <ul className="space-y-2 mb-6">
                  {card.subcategories?.map((sub, sIdx) => (
                    <li key={sIdx} className="flex items-center text-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#3e4a5e] mr-2 shrink-0" />
                      <Link
                        href={sub.href}
                        className="text-[#3e4a5e] hover:text-[#1b7dae] font-medium transition-colors"
                      >
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <Link
                  href={card.href}
                  className="inline-block text-xs font-bold bg-[#1b7dae] hover:bg-[#145d82] text-white px-4 py-2 rounded-full shadow-xs transition-colors"
                >
                  Mua sắm ngay
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
