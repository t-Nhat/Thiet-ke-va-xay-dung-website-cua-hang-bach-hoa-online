import type {
  DeliveryStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/admin";

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; badgeClass: string }
> = {
  cod: {
    label: "COD (Tiền mặt)",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  bank_transfer: {
    label: "Chuyển khoản",
    badgeClass: "bg-blue-50 text-[#1b7dae] border-blue-200",
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  unpaid: {
    label: "Chưa thanh toán",
    badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
  },
  pending_verification: {
    label: "Chờ xác nhận CK",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
  },
  paid: {
    label: "Đã thanh toán",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export const DELIVERY_STATUS_META: Record<
  DeliveryStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Chờ xử lý",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  preparing: {
    label: "Đang chuẩn bị",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  shipping: {
    label: "Đang giao hàng",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  delivered: {
    label: "Đã giao thành công",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  cancelled: {
    label: "Đã hủy",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
};
