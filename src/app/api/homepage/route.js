import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import { DEFAULT_GROCERY_PRODUCTS, sanitizeProductsList } from "@/data/groceryData";
import { BRANDS, CATEGORY_CARDS, SLIDER_IMAGES, NOODLE_PRODUCTS } from "@/data/mockData";
import { listVouchersRepo, listReviewsRepo } from "@/lib/dataStore";

export const dynamic = "force-dynamic";

async function loadProducts() {
  if (process.env.MONGODB_URI) {
    try {
      await connectToDatabase();
      const docs = await Product.find().sort({ createdAt: -1 });
      if (docs.length > 0) {
        return sanitizeProductsList(docs.map((p) => ({ id: p._id.toString(), ...p.toObject() })));
      }
    } catch (e) {
      console.warn("Homepage loadProducts fallback:", e.message);
    }
  }
  return DEFAULT_GROCERY_PRODUCTS;
}

export async function GET() {
  try {
    const [products, vouchersRes, reviewsRes] = await Promise.all([
      loadProducts(),
      listVouchersRepo(),
      listReviewsRepo(),
    ]);

    const reviews = reviewsRes.data || [];

    // Enrich product ratings dynamically from reviews repository
    const reviewsByProduct = new Map();
    for (const r of reviews) {
      const key = r.productSlug || r.productId;
      const list = reviewsByProduct.get(key) || [];
      list.push(r);
      reviewsByProduct.set(key, list);
    }

    const enrichedProducts = products.map((p) => {
      const matched =
        reviewsByProduct.get(p.slug) || reviewsByProduct.get(p.id) || [];
      if (matched.length === 0) return p;
      const avg =
        matched.reduce((s, r) => s + (Number(r.rating) || 5), 0) / matched.length;
      return {
        ...p,
        rating: Number(avg.toFixed(1)),
        reviewsCount: Math.max(p.reviewsCount || 0, matched.length),
      };
    });

    // 1. Hero Slides
    const heroSlides = [
      {
        id: 1,
        title: "Cửa Hàng Bách Hóa Online - Siêu Thị Tạp Hóa Tiện Lợi",
        subtitle:
          "Thực phẩm khô, mì ăn liền, dầu ăn, gạo sạch, sữa và gia vị thiết yếu. Date mới 100%, giao nhanh tận cửa trong 2 giờ.",
        image: SLIDER_IMAGES[0]?.image,
        buttonText: "MUA SẮM NGAY",
        href: "/collections/all",
        badge: "Giá Bình Ổn - Tích Điểm CRM",
      },
      {
        id: 2,
        title: "Đại Tiệc Mì & Gia Vị Giá Sốc - Tiết Kiệm Lên Đến 20%",
        subtitle:
          "Mì Hảo Hảo, Simply, Nam Ngư, hạt nêm Knorr, bột ngọt Ajinomoto đóng thùng tiện lợi giá ưu đãi cho mọi gia đình.",
        image: SLIDER_IMAGES[1]?.image,
        buttonText: "XEM FLASH SALE",
        href: "/collections/all?flashSale=true",
        badge: "Flash Sale Giờ Vàng Mỗi Ngày",
      },
    ];

    // 2. Promo Banners
    const promoBanners = [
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

    // 3. Category Blocks mapped to live working Next.js routes
    const categoryQueryMap = {
      "Gia vị tổng hợp": "Dầu ăn, nước chấm, gia vị",
      "Sữa các loại": "Sữa uống các loại",
      "Bánh kẹo các loại": "Bánh kẹo các loại",
      "Đồ uống các loại": "Đồ uống các loại",
    };
    const categoryBlocks = CATEGORY_CARDS.map((card, idx) => {
      const catQuery = categoryQueryMap[card.title] || card.title;
      return {
        id: `cat-block-${idx + 1}`,
        title: card.title,
        bgImage: card.bgImage,
        href: `/collections/all?category=${encodeURIComponent(catQuery)}`,
        subcategories: (card.subcategories || []).map((sub) => ({
          name: sub.name,
          href: `/search?query=${encodeURIComponent(sub.name)}`,
        })),
      };
    });

    // 4. Brands mapped to working catalog/search links
    const knownBrands = new Set(enrichedProducts.map((p) => p.brand?.toLowerCase()));
    const brands = BRANDS.map((b) => ({
      ...b,
      href: knownBrands.has(b.name.toLowerCase())
        ? `/collections/all?brand=${encodeURIComponent(b.name)}`
        : `/search?query=${encodeURIComponent(b.name)}`,
    }));

    // 5. Flash Sale Products
    const flashSaleProducts = enrichedProducts
      .filter((p) => p.isFlashSale || (p.discountPercent && p.discountPercent > 0))
      .slice(0, 5)
      .map((p) => ({
        ...p,
        totalStock: (p.stock || 50) + (p.soldCount || 30),
      }));

    // 6. Noodle Section Products (combining DB noodle products + rich noodle items with their own slugs)
    const dbNoodles = enrichedProducts.filter(
      (p) => p.category === "Mì, cháo, phở, bún ăn liền"
    );
    const noodleExtras = NOODLE_PRODUCTS.filter(
      (np) =>
        !dbNoodles.some(
          (dp) =>
            dp.slug === np.slug ||
            dp.name.toLowerCase() === np.name.toLowerCase() ||
            (dp.name.toLowerCase().includes("modern") && np.name.toLowerCase().includes("modern"))
        )
    ).map((np) => ({
      ...np,
      slug: np.slug || np.id,
      category: np.category || "Mì, cháo, phở, bún ăn liền",
      unit: np.unit || "Gói / Ly",
    }));
    const noodleProducts = [...dbNoodles, ...noodleExtras].slice(0, 9);

    // 7. Product Tabs Section (real grocery categories from Cửa Hàng Bách Hóa Online)
    const productTabs = [
      {
        id: "all",
        label: "Nổi bật nhất",
        products: enrichedProducts.slice(0, 4),
      },
      {
        id: "noodles",
        label: "Mì, cháo, phở ăn liền",
        products: enrichedProducts
          .filter((p) => p.category === "Mì, cháo, phở, bún ăn liền")
          .slice(0, 4),
      },
      {
        id: "spices",
        label: "Dầu ăn & Gia vị",
        products: enrichedProducts
          .filter((p) => p.category === "Dầu ăn, nước chấm, gia vị")
          .slice(0, 4),
      },
      {
        id: "milk-drinks",
        label: "Sữa & Đồ uống",
        products: enrichedProducts
          .filter(
            (p) =>
              p.category === "Sữa uống các loại" || p.category === "Đồ uống các loại"
          )
          .slice(0, 4),
      },
      {
        id: "snacks-rice",
        label: "Gạo & Bánh kẹo",
        products: enrichedProducts
          .filter(
            (p) =>
              p.category === "Gạo, bột, đồ khô" || p.category === "Bánh kẹo các loại"
          )
          .slice(0, 4),
      },
    ].filter((tab) => tab.products.length > 0);

    // 8. Active Vouchers for Homepage display
    const now = new Date();
    const activeVouchers = (vouchersRes.data || []).filter((v) => {
      if (!v.isActive || v.usedCount >= v.usageLimit) return false;
      const start = new Date(`${v.startDate}T00:00:00`);
      const end = new Date(`${v.endDate}T23:59:59`);
      return now >= start && now <= end;
    });

    // 9. Best Sellers & Recent Reviews
    const bestSellers = enrichedProducts.filter((p) => p.isBestSeller).slice(0, 4);
    const recentReviews = reviews.slice(0, 4);

    return NextResponse.json({
      success: true,
      data: {
        heroSlides,
        promoBanners,
        categoryBlocks,
        brands,
        flashSaleProducts,
        noodleBanner: {
          image:
            "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_banner_small.jpg?1724383668661",
          href: `/collections/all?category=${encodeURIComponent("Mì, cháo, phở, bún ăn liền")}`,
        },
        noodleProducts,
        productTabsBanner: {
          image:
            "https://bizweb.dktcdn.net/100/468/279/themes/881366/assets/wolf_module_product_banner.jpg?1724383668661",
          href: "/collections/all",
        },
        productTabs,
        bestSellers,
        vouchers: activeVouchers,
        recentReviews,
        productsCount: enrichedProducts.length,
      },
      sources: {
        vouchers: vouchersRes.source,
        reviews: reviewsRes.source,
      },
    });
  } catch (error) {
    console.error("GET /api/homepage error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
