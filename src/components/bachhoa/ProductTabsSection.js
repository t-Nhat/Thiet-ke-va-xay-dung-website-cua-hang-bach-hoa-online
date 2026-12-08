"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingCart, Star, Check } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function ProductTabsSection({ tabs, banner }) {
  const { addToCart } = useCart();
  const [tabList, setTabList] = useState(tabs && tabs.length > 0 ? tabs : []);
  const [activeTabId, setActiveTabId] = useState(
    tabs && tabs.length > 0 ? tabs[0].id : "all"
  );
  const [addedId, setAddedId] = useState(null);
  const [bannerInfo, setBannerInfo] = useState(
    banner || {
      image:
        "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_module_product_banner.jpg?1724383668661",
      href: "/collections/all",
    }
  );

  useEffect(() => {
    if (tabs && tabs.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        setTabList(tabs);
        if (!tabs.some((t) => t.id === activeTabId)) {
          setActiveTabId(tabs[0].id);
        }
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
        if (mounted && json?.data?.productTabs?.length > 0) {
          setTabList(json.data.productTabs);
          setActiveTabId(json.data.productTabs[0].id);
          if (json.data.productTabsBanner) setBannerInfo(json.data.productTabsBanner);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [tabs, banner]);

  const formatPrice = (price) => new Intl.NumberFormat("vi-VN").format(price || 0) + "₫";

  const activeTab = tabList.find((t) => t.id === activeTabId) || tabList[0];
  const products = activeTab?.products || [];

  const handleAdd = (prod) => {
    if (!addToCart(prod, 1)) return;
    setAddedId(prod.id);
    setTimeout(() => setAddedId(null), 1200);
  };

  if (tabList.length === 0) return null;

  return (
    <section className="mt-8 bg-[#f1f5f9] py-8 rounded-3xl max-w-[1200px] mx-auto px-4 sm:px-6">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#212b36]">
            Mặt Hàng Tạp Hóa Theo Ngành
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Chọn nhanh theo từng nhóm nhu yếu phẩm gia đình
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {tabList.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabId(tab.id)}
              className={`text-xs sm:text-sm px-4 py-2 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeTabId === tab.id
                  ? "bg-[#1b7dae] text-white shadow-xs"
                  : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        <div className="hidden sm:block md:col-span-3 rounded-2xl overflow-hidden shadow-xs">
          <Link href={bannerInfo.href} className="block h-full group relative overflow-hidden">
            <img
              src={bannerInfo.image}
              alt="Banner Tất cả sản phẩm Cửa Hàng Bách Hóa Online"
              className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
            />
          </Link>
        </div>

        <div className="md:col-span-9">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {products.map((prod) => {
              const isAdded = addedId === prod.id;
              return (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl p-3 flex flex-col justify-between hover:shadow-lg transition-all group relative border border-gray-100"
                >
                  {prod.discountPercent > 0 && (
                    <span className="absolute top-2.5 left-2.5 bg-[#df4c00] text-white text-[10px] font-black px-2 py-0.5 rounded-full z-10">
                      -{prod.discountPercent}%
                    </span>
                  )}

                  <Link
                    href={`/products/${prod.slug || prod.id}`}
                    className="relative aspect-square w-full mb-2 overflow-hidden flex items-center justify-center bg-gray-50 rounded-xl p-2"
                  >
                    <img
                      src={prod.image}
                      alt={prod.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  <div className="space-y-1.5 flex-1 flex flex-col justify-between">
                    <Link
                      href={`/products/${prod.slug || prod.id}`}
                      className="text-xs sm:text-sm font-bold text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-snug"
                    >
                      {prod.name}
                    </Link>

                    <div>
                      <div className="flex items-center gap-1 text-[11px] text-amber-500 font-bold mb-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{prod.rating || 5.0}</span>
                        <span className="text-gray-400 font-normal ml-auto">
                          {prod.unit || ""}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-[#df4c00]">
                          {formatPrice(prod.price)}
                        </span>
                        {prod.originalPrice > prod.price && (
                          <span className="text-xs text-gray-400 line-through">
                            {formatPrice(prod.originalPrice)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAdd(prod)}
                        className={`mt-2 w-full py-1.5 px-2 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isAdded ? "bg-emerald-600" : "bg-[#1b7dae] hover:bg-[#145d82]"
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Đã thêm</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>Chọn mua</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
