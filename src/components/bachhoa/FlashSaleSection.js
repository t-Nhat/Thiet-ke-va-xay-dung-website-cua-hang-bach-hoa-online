"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Flame, ShoppingCart, Clock, Check } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function FlashSaleSection({ products }) {
  const { addToCart } = useCart();
  const [items, setItems] = useState(
    products && products.length > 0 ? products : []
  );
  const [addedId, setAddedId] = useState(null);
  const [timeLeft, setTimeLeft] = useState({ hours: 3, minutes: 42, seconds: 18 });

  useEffect(() => {
    if (products && products.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (active) setItems(products);
      });
      return () => {
        active = false;
      };
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.flashSaleProducts?.length > 0) {
          setItems(json.data.flashSaleProducts);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [products]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 12, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatNumber = (num) => num.toString().padStart(2, "0");
  const formatPrice = (price) => new Intl.NumberFormat("vi-VN").format(price || 0) + "₫";

  const handleAdd = (product) => {
    if (!addToCart(product, 1)) return;
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1200);
  };

  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="bg-gradient-to-r from-[#ff463b] via-[#ff5c39] to-[#ff7b29] rounded-3xl overflow-hidden shadow-xl">
          {/* Header */}
          <div className="px-4 py-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-3 text-white">
            <div className="text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2">
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
                  <Link href="/collections/all?flashSale=true" className="hover:text-[#ffe818] transition-colors">
                    Flash Sale Tạp Hóa Giá Sốc
                  </Link>
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#ffd400] text-gray-900 font-black text-[11px]">
                  HOT
                </span>
              </div>
              <p className="text-xs sm:text-sm text-red-100 mt-0.5">
                Mì ăn liền, dầu ăn, sữa, bánh kẹo ưu đãi giờ vàng mỗi ngày
              </p>
            </div>

            <div className="flex items-center gap-2 bg-black/20 px-3.5 py-2 rounded-2xl">
              <Clock className="w-4 h-4 text-[#ffd400]" />
              <span className="text-xs sm:text-sm font-semibold text-white">Kết thúc sau</span>
              <div className="flex items-center gap-1.5 text-black font-black">
                <div className="bg-[#ffd400] px-2 py-1 rounded-lg text-center min-w-[34px] text-sm">
                  {formatNumber(timeLeft.hours)}
                </div>
                <span className="text-[#ffd400] font-bold">:</span>
                <div className="bg-[#ffd400] px-2 py-1 rounded-lg text-center min-w-[34px] text-sm">
                  {formatNumber(timeLeft.minutes)}
                </div>
                <span className="text-[#ffd400] font-bold">:</span>
                <div className="bg-[#ffd400] px-2 py-1 rounded-lg text-center min-w-[34px] text-sm">
                  {formatNumber(timeLeft.seconds)}
                </div>
              </div>
            </div>
          </div>

          {/* Grid */}
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {items.map((product) => {
              const totalStock = product.totalStock || (product.stock || 50) + (product.soldCount || 20);
              const percentSold = Math.min(
                95,
                Math.max(15, Math.round(((product.soldCount || 15) / totalStock) * 100))
              );
              const isAdded = addedId === product.id;

              return (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl p-3 flex flex-col justify-between hover:shadow-lg transition-shadow group relative"
                >
                  {product.discountPercent > 0 && (
                    <div className="absolute top-2.5 left-2.5 bg-[#ff424e] text-white text-[10px] font-black px-2 py-0.5 rounded-full z-10">
                      -{product.discountPercent}%
                    </div>
                  )}

                  <Link
                    href={`/products/${product.slug || product.id}`}
                    className="relative aspect-square w-full mb-2 overflow-hidden flex items-center justify-center bg-gray-50 rounded-xl p-2"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  <div className="space-y-1.5 flex-1 flex flex-col justify-between">
                    <Link
                      href={`/products/${product.slug || product.id}`}
                      className="text-xs sm:text-sm font-bold text-gray-800 line-clamp-2 hover:text-[#1b7dae] transition-colors leading-snug"
                    >
                      {product.name}
                    </Link>

                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-[#df4c00]">
                        {formatPrice(product.price)}
                      </span>
                      {product.originalPrice > product.price && (
                        <span className="text-xs text-gray-400 line-through">
                          {formatPrice(product.originalPrice)}
                        </span>
                      )}
                    </div>

                    <div className="mt-1">
                      <div className="bg-[#ffaaaf] h-4 rounded-full relative overflow-hidden flex items-center">
                        <div
                          className="bg-[#ff424e] h-full absolute left-0 top-0 transition-all duration-500 rounded-full"
                          style={{ width: `${percentSold}%` }}
                        />
                        <div className="relative z-10 w-full flex items-center justify-center text-[10px] text-white font-bold">
                          <Flame className="w-3 h-3 mr-0.5 fill-yellow-300 text-yellow-300" />
                          <span>Đã bán {product.soldCount || 0}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      className={`mt-2 w-full py-1.5 px-2 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        isAdded ? "bg-emerald-600" : "bg-[#1b7dae] hover:bg-[#145d82]"
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Đã thêm!</span>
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
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
