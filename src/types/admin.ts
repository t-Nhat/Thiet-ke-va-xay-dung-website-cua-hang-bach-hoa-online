import type { Product } from "@/data/mockData";

export interface AdminProduct extends Product {
  category: string;
  unit: string;
  brand: string;
  totalStock: number;
  soldCount: number;
  isFlashSale: boolean;
  description?: string;
}

export type PaymentMethod = "cod" | "bank_transfer";

export type PaymentStatus = "unpaid" | "pending_verification" | "paid";

export type DeliveryStatus =
  | "pending"
  | "preparing"
  | "shipping"
  | "delivered"
  | "cancelled";

export interface AdminOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  items: AdminOrderItem[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  voucherCode?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  transferReference?: string;
  paidAt?: string;
  createdAt: string;
  note?: string;
}

export type VoucherDiscountType = "percent" | "fixed";

export interface AdminVoucher {
  id: string;
  code: string;
  description: string;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export type ProductInput = Omit<AdminProduct, "id" | "soldCount"> & {
  soldCount?: number;
};

export type VoucherInput = Omit<AdminVoucher, "id" | "usedCount"> & {
  usedCount?: number;
};
