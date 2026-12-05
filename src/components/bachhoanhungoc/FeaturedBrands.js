"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";

export function FeaturedBrands({ brands }) {
  const [items, setItems] = useState(brands && brands.length > 0 ? brands : []);

  useEffect(() => {
    if (brands && brands.length > 0) {
      setItems(brands);
      return;
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.brands?.length > 0) {
          setItems(json.data.brands);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [brands]);

  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="border-b border-gray-200 pb-2 mb-5">
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
            Thương Hiệu Nổi Bật Đồng Hành
          </h2>
          <p className="text-xs text-gray-500">
            Phân phối chính hãng từ các tập đoàn thực phẩm và tiêu dùng hàng đầu
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          <div className="hidden sm:block md:col-span-4 rounded-2xl overflow-hidden shadow-xs">
            <Link href="/collections/all" className="block h-full group relative overflow-hidden">
              <img
                src="https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_brand_image.jpg?1724383668661"
                alt="Thương hiệu nổi bật Cửa Hàng Bách Hóa Online"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </Link>
          </div>

          <div className="md:col-span-8">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3">
              {items.map((brand) => (
                <Link
                  key={brand.id}
                  href={brand.href}
                  title={brand.name}
                  className="bg-white border border-gray-200 hover:border-[#1b7dae] rounded-xl p-2.5 flex items-center justify-center h-16 sm:h-20 transition-all hover:shadow-xs group"
                >
                  <img
                    src={brand.logo}
                    alt={brand.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-all duration-200"
                    loading="lazy"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
