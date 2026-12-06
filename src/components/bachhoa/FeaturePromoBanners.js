"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

const FALLBACK_BANNERS = [
  {
    id: "banner-1",
    title: "Ưu đãi thực phẩm thiết yếu - Săn sale đón lễ",
    image: "/images/feature-banner-1.jpg",
    href: "/collections/all?flashSale=true",
  },
  {
    id: "banner-2",
    title: "Giao siêu tốc 2H - Hàng chính hãng date mới",
    image: "/images/feature-banner-2.jpg",
    href: "/collections/all",
  },
];

export function FeaturePromoBanners({ banners }) {
  const [items, setItems] = useState(
    banners && banners.length > 0 ? banners : FALLBACK_BANNERS
  );

  useEffect(() => {
    if (banners && banners.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (active) setItems(banners);
      });
      return () => {
        active = false;
      };
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.promoBanners?.length > 0) {
          setItems(json.data.promoBanners);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [banners]);

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
              Banner Khuyến Mãi Nổi Bật
            </h2>
            <p className="text-xs text-gray-500">
              Săn deal hot mỗi ngày — giảm đến 50% các mặt hàng thiết yếu
            </p>
          </div>
          <Link
            href="/collections/all?flashSale=true"
            className="text-xs font-bold text-[#1b7dae] hover:text-[#15638c] flex items-center gap-1"
          >
            Xem ưu đãi <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((b, idx) => (
            <Link
              key={b.id || idx}
              href={b.href || "/collections/all"}
              className="block rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-shadow group"
            >
              <img
                src={b.image}
                alt={b.title || `Cửa Hàng Bách Hóa Online Khuyến Mãi ${idx + 1}`}
                className="w-full h-auto object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
