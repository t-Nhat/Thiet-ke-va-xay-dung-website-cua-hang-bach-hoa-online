import {
  CATALOG_PRODUCTS,
  FLASH_SALE_PRODUCTS,
  MEGA_MENU_CATEGORIES,
  NOODLE_PRODUCTS,
} from "@/data/mockData";
import type { AdminOrder, AdminProduct, AdminVoucher } from "@/types/admin";

export const PRODUCT_CATEGORIES: string[] = MEGA_MENU_CATEGORIES.map(
  (c) => c.title
);

export const PRODUCT_UNITS: string[] = [
  "Gói",
  "Ly",
  "Hộp",
  "Chai",
  "Lon",
  "Túi",
  "Thùng",
  "Combo",
  "Kg",
];

function inferBrand(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("hảo hảo") || lower.includes("modern") || lower.includes("đệ nhất")) {
    return "Acecook";
  }
  if (lower.includes("kokomi") || lower.includes("nam ngư")) return "Masan";
  if (lower.includes("milo") || lower.includes("nestle")) return "Nestlé";
  if (lower.includes("lavie")) return "La Vie";
  if (lower.includes("dove")) return "Unilever";
  if (lower.includes("oreo") || lower.includes("afc")) return "Mondelez";
  if (lower.includes("cung đình")) return "Micoem";
  if (lower.includes("3 miền")) return "Uniben";
  return "Cửa Hàng Bách Hóa Online";
}

export const INITIAL_ADMIN_PRODUCTS: AdminProduct[] = [
  ...CATALOG_PRODUCTS.map((p, idx) => ({
    ...p,
    category: p.category || "Đồ uống các loại",
    unit: p.name.toLowerCase().includes("thùng")
      ? "Thùng"
      : p.name.toLowerCase().includes("combo")
        ? "Combo"
        : p.name.toLowerCase().includes("chai")
          ? "Chai"
          : p.name.toLowerCase().includes("hộp")
            ? "Hộp"
            : "Gói",
    brand: inferBrand(p.name),
    originalPrice: p.originalPrice ?? Math.round(p.price * 1.12),
    discountPercent: p.discountPercent ?? 10,
    totalStock: p.totalStock ?? 45 + ((idx * 17) % 80),
    soldCount: p.soldCount ?? 18 + idx * 7,
    isFlashSale: idx < 4,
    description: "Sản phẩm chính hãng phân phối tại Cửa Hàng Bách Hóa Online.",
  })),
  ...FLASH_SALE_PRODUCTS.map((p, idx) => ({
    ...p,
    category: "Mì, cháo, phở, bún ăn liền",
    unit: p.name.toLowerCase().includes("ly") ? "Ly" : "Gói",
    brand: inferBrand(p.name),
    totalStock: p.totalStock ?? 60,
    soldCount: p.soldCount ?? 25 + idx * 9,
    isFlashSale: true,
    description: "Sản phẩm khuyến mãi Flash Sale giá tốt.",
  })),
  ...NOODLE_PRODUCTS.slice(0, 4).map((p, idx) => ({
    ...p,
    id: `admin-${p.id}`,
    category: "Mì, cháo, phở, bún ăn liền",
    unit: p.name.toLowerCase().includes("ly") ? "Ly" : "Gói",
    brand: inferBrand(p.name),
    originalPrice: Math.round(p.price * 1.1),
    discountPercent: 9,
    totalStock: idx === 1 ? 6 : 70 + idx * 10,
    soldCount: 30 + idx * 5,
    isFlashSale: false,
    description: "Mì ăn liền bán chạy hàng ngày.",
  })),
];

export const INITIAL_ADMIN_ORDERS: AdminOrder[] = [
  {
    id: "ord-1",
    code: "BHNN-261205-001",
    customerName: "Nguyễn Minh Anh",
    customerPhone: "0912345678",
    shippingAddress: "128 Ấp Bắc, Phường 4, TP. Mỹ Tho, Tiền Giang",
    items: [
      {
        productId: "cat-11",
        productName: "THÙNG 16 HỘP Bánh Quy AFC 172g Các Vị",
        quantity: 1,
        unitPrice: 455000,
      },
      {
        productId: "cat-8",
        productName: "Nước Khoáng Thiên Nhiên Lavie Chai 500ml",
        quantity: 2,
        unitPrice: 46000,
      },
    ],
    subtotal: 547000,
    discountAmount: 50000,
    shippingFee: 0,
    totalAmount: 497000,
    voucherCode: "NHUNGOC50K",
    paymentMethod: "bank_transfer",
    paymentStatus: "pending_verification",
    deliveryStatus: "pending",
    transferReference: "VCB 982341 - BHNN001",
    createdAt: "2026-12-05T08:40:00+07:00",
    note: "Giao giờ hành chính giúp mình",
  },
  {
    id: "ord-2",
    code: "BHNN-261205-002",
    customerName: "Trần Quốc Bảo",
    customerPhone: "0987654321",
    shippingAddress: "45 Lý Thường Kiệt, Phường 5, TP. Mỹ Tho, Tiền Giang",
    items: [
      {
        productId: "cat-7",
        productName: "Thức Uống Lúa Mạch Milo ActiveGo Nestle Hủ 400g",
        quantity: 2,
        unitPrice: 76000,
      },
      {
        productId: "cat-12",
        productName: "Bánh Oreo Socola Pie Hộp 112g",
        quantity: 3,
        unitPrice: 24000,
      },
    ],
    subtotal: 224000,
    discountAmount: 22400,
    shippingFee: 15000,
    totalAmount: 216600,
    voucherCode: "GIAM10PT",
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    deliveryStatus: "preparing",
    createdAt: "2026-12-05T09:15:00+07:00",
  },
  {
    id: "ord-3",
    code: "BHNN-261204-003",
    customerName: "Lê Thị Thu Hà",
    customerPhone: "0909112233",
    shippingAddress: "212 Trần Hưng Đạo, Phường 6, TP. Mỹ Tho, Tiền Giang",
    items: [
      {
        productId: "cat-9",
        productName: "Sữa Tắm Dưỡng Thể Dove Dưỡng Ẩm Chuyển Sâu 500g",
        quantity: 1,
        unitPrice: 141000,
      },
      {
        productId: "cat-10",
        productName: "Combo 6 Ly - Mì Hảo Hảo Ly 67g",
        quantity: 2,
        unitPrice: 77000,
      },
    ],
    subtotal: 295000,
    discountAmount: 0,
    shippingFee: 0,
    totalAmount: 295000,
    paymentMethod: "bank_transfer",
    paymentStatus: "paid",
    deliveryStatus: "shipping",
    transferReference: "MB 441029 - BHNN003",
    paidAt: "2026-12-04T15:20:00+07:00",
    createdAt: "2026-12-04T15:05:00+07:00",
  },
  {
    id: "ord-4",
    code: "BHNN-261204-004",
    customerName: "Phạm Hoàng Nam",
    customerPhone: "0933445566",
    shippingAddress: "79 Hùng Vương, Phường 1, TP. Mỹ Tho, Tiền Giang",
    items: [
      {
        productId: "cat-1",
        productName: "Giấm Gạo Lên Men Lisa Chai 400ml",
        quantity: 3,
        unitPrice: 16000,
      },
      {
        productId: "cat-2",
        productName: "Mì Ký Tân Bình Túi 1Kg Có Gói Gia Vị",
        quantity: 2,
        unitPrice: 35000,
      },
    ],
    subtotal: 118000,
    discountAmount: 0,
    shippingFee: 15000,
    totalAmount: 133000,
    paymentMethod: "cod",
    paymentStatus: "paid",
    deliveryStatus: "delivered",
    paidAt: "2026-12-04T18:10:00+07:00",
    createdAt: "2026-12-04T10:30:00+07:00",
  },
  {
    id: "ord-5",
    code: "BHNN-261203-005",
    customerName: "Võ Ngọc Hân",
    customerPhone: "0977889900",
    shippingAddress: "15 Nguyễn Trãi, Phường 7, TP. Mỹ Tho, Tiền Giang",
    items: [
      {
        productId: "cat-6",
        productName: "Mì Xào Giòn Châu Cường 490g Loại Chưa Chiên",
        quantity: 4,
        unitPrice: 42000,
      },
    ],
    subtotal: 168000,
    discountAmount: 15000,
    shippingFee: 15000,
    totalAmount: 168000,
    voucherCode: "FREESHIP15K",
    paymentMethod: "bank_transfer",
    paymentStatus: "unpaid",
    deliveryStatus: "pending",
    transferReference: "Chưa nhận nội dung CK",
    createdAt: "2026-12-03T16:45:00+07:00",
    note: "Khách báo chuyển khoản lại trong tối nay",
  },
];

export const INITIAL_ADMIN_VOUCHERS: AdminVoucher[] = [
  {
    id: "v-1",
    code: "NHUNGOC50K",
    description: "Giảm trực tiếp 50.000₫ cho đơn hàng từ 350.000₫",
    discountType: "fixed",
    discountValue: 50000,
    minOrderAmount: 350000,
    usageLimit: 100,
    usedCount: 28,
    startDate: "2026-11-01",
    endDate: "2026-12-31",
    isActive: true,
  },
  {
    id: "v-2",
    code: "GIAM10PT",
    description: "Giảm 10% (tối đa 40.000₫) cho mọi đơn hàng từ 150.000₫",
    discountType: "percent",
    discountValue: 10,
    maxDiscount: 40000,
    minOrderAmount: 150000,
    usageLimit: 200,
    usedCount: 64,
    startDate: "2026-11-15",
    endDate: "2026-12-31",
    isActive: true,
  },
  {
    id: "v-3",
    code: "FREESHIP15K",
    description: "Hỗ trợ 15.000₫ phí giao hàng nội thành Mỹ Tho",
    discountType: "fixed",
    discountValue: 15000,
    minOrderAmount: 100000,
    usageLimit: 300,
    usedCount: 142,
    startDate: "2026-10-01",
    endDate: "2026-12-25",
    isActive: true,
  },
  {
    id: "v-4",
    code: "TETSUMVAY20",
    description: "Ưu đãi 20% mừng mùa mua sắm cuối năm (đang tạm khóa)",
    discountType: "percent",
    discountValue: 20,
    maxDiscount: 100000,
    minOrderAmount: 500000,
    usageLimit: 50,
    usedCount: 0,
    startDate: "2026-12-20",
    endDate: "2027-01-25",
    isActive: false,
  },
];
