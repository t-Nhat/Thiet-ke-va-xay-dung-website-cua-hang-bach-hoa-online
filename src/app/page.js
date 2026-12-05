"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Truck, ShieldCheck, Package, Tag, Star } from "lucide-react";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { HeroSlider } from "@/components/bachhoanhungoc/HeroSlider";
import { HomeVoucherSection } from "@/components/bachhoanhungoc/HomeVoucherSection";
import { FlashSaleSection } from "@/components/bachhoanhungoc/FlashSaleSection";
import { FeaturePromoBanners } from "@/components/bachhoanhungoc/FeaturePromoBanners";
import { CategoryBlocks } from "@/components/bachhoanhungoc/CategoryBlocks";
import { ProductTabsSection } from "@/components/bachhoanhungoc/ProductTabsSection";
import { FeaturedBrands } from "@/components/bachhoanhungoc/FeaturedBrands";
import { NoodleSection } from "@/components/bachhoanhungoc/NoodleSection";
import { HomeReviewsSection } from "@/components/reviews/HomeReviewsSection";
import { ProductCard } from "@/components/grocery/ProductCard";
import { useProducts } from "@/context/ProductContext";
import { useVouchers } from "@/context/VoucherContext";

const VALUE_PROPS = [
  {
    icon: Truck,
    title: "Giao Siêu Tốc 2H",
    desc: "Nội thành TP. Mỹ Tho & lân cận",
    color: "text-blue-600 bg-blue-50",
  },
  {
    icon: Package,
    title: "100% Date Mới",
    desc: "Chính hãng Acecook, Masan, Vinamilk",
    color: "text-emerald-600 bg-emerald-50",
  },
  {
    icon: Tag,
    title: "Giá Tốt Tiết Kiệm",
    desc: "Mua thùng & combo ưu đãi lớn",
    color: "text-amber-600 bg-amber-50",
  },
  {
    icon: ShieldCheck,
    title: "Đồng Kiểm Khi Nhận",
    desc: "Kiểm tra hàng trước, đổi trả 48H",
    color: "text-indigo-600 bg-indigo-50",
  },
];

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { products: contextProducts } = useProducts();
  const { vouchers: contextVouchers } = useVouchers();

  const [homepageData, setHomepageData] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/homepage")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.success && json.data) {
          setHomepageData(json.data);
        }
      })
      .catch((err) => console.warn("Failed loading /api/homepage:", err));
    return () => {
      mounted = false;
    };
  }, []);

  const bestSellers =
    homepageData?.bestSellers?.length > 0
      ? homepageData.bestSellers
      : contextProducts.filter((p) => p.isBestSeller).slice(0, 4);

  const activeVouchers =
    homepageData?.vouchers?.length > 0
      ? homepageData.vouchers
      : contextVouchers.filter((v) => v.isActive && v.usedCount < v.usageLimit);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] font-sans antialiased pb-14 lg:pb-0 flex flex-col justify-between">
      <div>
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        <main className="space-y-8 sm:space-y-10 pb-12">
          {/* 1. Hero Slider (API driven) */}
          <HeroSlider slides={homepageData?.heroSlides} />

          {/* 2. Value Props Strip */}
          <section className="max-w-[1200px] mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              {VALUE_PROPS.map((item, index) => {
                const Icon = item.icon;
                return (
                  <div
                    key={index}
                    className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs border border-gray-100 flex items-center gap-3 hover:shadow-md transition-shadow"
                  >
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm text-gray-900 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-[10px] sm:text-xs text-gray-500 line-clamp-1">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Feature Promo Banners (API driven) */}
          <FeaturePromoBanners banners={homepageData?.promoBanners} />

          {/* 4. Category Blocks (API driven) */}
          <CategoryBlocks blocks={homepageData?.categoryBlocks} />

          {/* 5. Voucher Section on Homepage (API driven + PostgreSQL) */}
          <HomeVoucherSection vouchers={activeVouchers} />

          {/* 6. Flash Sale Section (API driven) */}
          <FlashSaleSection products={homepageData?.flashSaleProducts} />

          {/* 7. Product Tabs Section (API driven) */}
          <ProductTabsSection
            tabs={homepageData?.productTabs}
            banner={homepageData?.productTabsBanner}
          />

          {/* 8. Featured Brands (API driven) */}
          <FeaturedBrands brands={homepageData?.brands} />

          {/* 9. Noodle Section (API driven) */}
          <NoodleSection
            products={homepageData?.noodleProducts}
            banner={homepageData?.noodleBanner}
          />

          {/* 9. Best Sellers Grocery Showcase */}
          {bestSellers.length > 0 && (
            <section className="max-w-[1200px] mx-auto px-4">
              <div className="bg-amber-50/60 border border-amber-200/60 rounded-3xl p-5 sm:p-7">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold mb-1 shadow-2xs">
                      <Star className="w-3 h-3 fill-white" /> Top Sản Phẩm Bán Chạy Nhất
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                      Gia Đình Nào Cũng Cần
                    </h2>
                  </div>
                  <Link
                    href="/collections/all"
                    className="text-xs font-bold text-amber-700 hover:underline"
                  >
                    Xem thêm →
                  </Link>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {bestSellers.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 10. Customer Reviews Highlights (API driven) */}
          <HomeReviewsSection reviews={homepageData?.recentReviews} />
        </main>

        <Footer />
        <FloatingWidgets />
        <MobileNav
          isMobileMenuOpen={mobileMenuOpen}
          setIsMobileMenuOpen={setMobileMenuOpen}
        />
      </div>
    </div>
  );
}
