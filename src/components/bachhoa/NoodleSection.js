"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function NoodleSection({ products, banner }) {
  const { addToCart } = useCart();
  const [items, setItems] = useState(
    products && products.length > 0 ? products : []
  );
  const [bannerInfo, setBannerInfo] = useState(
    banner || {
      image:
        "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_banner_small.jpg?1724383668661",
      href: `/collections/all?category=${encodeURIComponent("Mì, cháo, phở, bún ăn liền")}`,
    }
  );

  useEffect(() => {
    if (products && products.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        setItems(products);
        if (banner) setBannerInfo(banner);
      });
      return () => {
        active = false;
      };
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.noodleProducts?.length > 0) {
          setItems(json.data.noodleProducts);
          if (json.data.noodleBanner) setBannerInfo(json.data.noodleBanner);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [products, banner]);

  const formatPrice = (price) => new Intl.NumberFormat("vi-VN").format(price || 0) + "₫";

  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          <div className="hidden sm:block md:col-span-3 rounded-2xl overflow-hidden shadow-xs">
            <Link href={bannerInfo.href} className="block h-full group relative overflow-hidden">
              <img
                src={bannerInfo.image}
                alt="Banner Mì cháo phở bún ăn liền"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </Link>
          </div>

          <div className="md:col-span-9">
            <div className="border-b border-gray-200 pb-2.5 mb-4 relative flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#212b36]">
                  <Link href={bannerInfo.href} className="hover:text-[#1b7dae] transition-colors">
                    Mì, Cháo, Phở, Bún Ăn Liền
                  </Link>
                </h2>
                <div className="absolute -bottom-px left-0 w-16 h-0.5 bg-[#1b7dae]" />
              </div>
              <Link
                href={bannerInfo.href}
                className="text-xs font-bold text-[#1b7dae] hover:underline flex items-center gap-0.5"
              >
                Xem thêm <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white border border-gray-100 hover:border-[#1b7dae]/40 rounded-xl p-2.5 flex items-center gap-3 hover:shadow-xs transition-all group"
                >
                  <Link
                    href={`/products/${prod.slug || prod.id}`}
                    className="w-[80px] h-[80px] shrink-0 overflow-hidden flex items-center justify-center bg-gray-50 rounded-lg p-1"
                  >
                    <img
                      src={prod.image}
                      alt={prod.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-200"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/products/${prod.slug || prod.id}`}
                      className="text-xs sm:text-sm font-bold text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-tight mb-1 block"
                    >
                      {prod.name}
                    </Link>
                    <div className="text-sm font-extrabold text-[#df4c00]">
                      {formatPrice(prod.price)}
                    </div>
                    <button
                      type="button"
                      onClick={() => addToCart(prod, 1)}
                      className="mt-1 text-[11px] text-[#1b7dae] hover:text-[#145d82] hover:underline font-bold cursor-pointer"
                    >
                      + Thêm vào giỏ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
