"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";

const FALLBACK_BANNERS = [
  {
    id: "banner-1",
    title: "Ưu đãi thực phẩm thiết yếu - Săn sale đón lễ",
    image:
      "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/feature_banner_1.jpg?1724383668661",
    href: "/collections/all?flashSale=true",
  },
  {
    id: "banner-2",
    title: "Giao siêu tốc 2H - Hàng chính hãng date mới",
    image:
      "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/feature_banner_2.jpg?1724383668661",
    href: "/collections/all",
  },
];

export function FeaturePromoBanners({ banners }) {
  const [items, setItems] = useState(
    banners && banners.length > 0 ? banners : FALLBACK_BANNERS
  );

  useEffect(() => {
    if (banners && banners.length > 0) {
      setItems(banners);
      return;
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
