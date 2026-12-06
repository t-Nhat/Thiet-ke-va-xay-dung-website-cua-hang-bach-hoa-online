"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from "lucide-react";

const FALLBACK_SLIDES = [
  {
    id: 1,
    title: "Cửa Hàng Bách Hóa Online - Siêu Thị Tạp Hóa Tiện Lợi",
    subtitle:
      "Thực phẩm khô, mì ăn liền, dầu ăn, gạo sạch, sữa và gia vị thiết yếu. Date mới 100%, giao nhanh tận cửa trong 2 giờ.",
    image: "/images/hero-banner-1.jpg",
    buttonText: "MUA SẮM NGAY",
    href: "/collections/all",
    badge: "Giá Bình Ổn - Tích Điểm CRM",
  },
  {
    id: 2,
    title: "Đại Tiệc Mì & Gia Vị Giá Sốc - Tiết Kiệm Lên Đến 20%",
    subtitle:
      "Mì Hảo Hảo, Simply, Nam Ngư, hạt nêm Knorr, bột ngọt Ajinomoto đóng thùng tiện lợi giá ưu đãi cho mọi gia đình.",
    image: "/images/hero-banner-2.jpg",
    buttonText: "XEM FLASH SALE",
    href: "/collections/all?flashSale=true",
    badge: "Flash Sale Giờ Vàng Mỗi Ngày",
  },
];

export function HeroSlider({ slides }) {
  const [items, setItems] = useState(
    slides && slides.length > 0 ? slides : FALLBACK_SLIDES
  );
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (slides && slides.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        setItems(slides);
        setCurrent((prev) => (prev >= slides.length ? 0 : prev));
      });
      return () => {
        active = false;
      };
    }
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.data?.heroSlides?.length > 0) {
          setItems(json.data.heroSlides);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [slides]);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % items.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [items.length]);

  const prevSlide = () => {
    setCurrent((prev) => (prev === 0 ? items.length - 1 : prev - 1));
  };
  const nextSlide = () => {
    setCurrent((prev) => (prev + 1) % items.length);
  };

  const activeSlide = items[current] || items[0];

  return (
    <section className="mt-3 sm:mt-4">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="relative rounded-3xl overflow-hidden group shadow-md bg-gray-900 text-white">
          <div className="relative min-h-[340px] sm:min-h-[430px] flex items-center">
            {items.map((slide, index) => (
              <div
                key={slide.id || index}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                  index === current ? "opacity-100 z-0" : "opacity-0 pointer-events-none"
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
              </div>
            ))}

            {/* Overlay Text & Actions */}
            <div className="relative z-10 max-w-2xl px-6 sm:px-10 py-10 space-y-4">
              {activeSlide?.badge && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1b7dae] text-white text-xs font-bold shadow-md">
                  <Sparkles className="w-3.5 h-3.5" />
                  {activeSlide.badge}
                </span>
              )}

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight text-white drop-shadow-sm">
                {activeSlide?.title}
              </h1>

              {activeSlide?.subtitle && (
                <p className="text-xs sm:text-sm text-gray-200 leading-relaxed max-w-xl">
                  {activeSlide.subtitle}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href={activeSlide?.href || "/collections/all"}
                  className="px-6 py-3 bg-gradient-to-r from-[#1b7dae] to-[#0284c7] hover:from-[#15638c] hover:to-[#0369a1] text-white font-extrabold rounded-2xl text-xs sm:text-sm shadow-xl transition-all flex items-center gap-2 hover:scale-105"
                >
                  {activeSlide?.buttonText || "MUA SẮM NGAY"}
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/order-tracking"
                  className="px-5 py-3 bg-white/20 hover:bg-white/30 text-white backdrop-blur-xs font-bold rounded-2xl text-xs sm:text-sm transition-all"
                >
                  Tra Cứu Đơn Hàng
                </Link>
              </div>
            </div>
          </div>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Slide trước"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow-md flex items-center justify-center text-gray-800 opacity-80 group-hover:opacity-100 transition-all duration-200 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Slide tiếp theo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow-md flex items-center justify-center text-gray-800 opacity-80 group-hover:opacity-100 transition-all duration-200 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-2">
                {items.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setCurrent(index)}
                    aria-label={`Đi tới slide ${index + 1}`}
                    className={`h-2 transition-all duration-300 rounded-full cursor-pointer ${
                      index === current ? "w-8 bg-[#1b7dae]" : "w-2 bg-white/60 hover:bg-white"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
