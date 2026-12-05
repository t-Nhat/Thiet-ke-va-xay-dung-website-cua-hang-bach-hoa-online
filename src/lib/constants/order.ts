import type {
  BankTransferAccountInfo,
  BankTransferInstruction,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/order";

export const ORDER_CODE_PREFIX = "NHUNGOC-";

/**
 * Matches e.g. "NHUNGOC-20261205-A7K9M2" or legacy "NHUNGOC-1082".
 * Rejects empty suffixes, lowercase, whitespace, or trailing/double hyphens.
 */
export const ORDER_CODE_REGEX = /^NHUNGOC-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const PAYMENT_METHODS = [
  "COD",
  "BANK_TRANSFER",
] as const satisfies readonly PaymentMethod[];

export const ORDER_STATUSES = [
  "PENDING",
  "AWAITING_PAYMENT",
  "CONFIRMED",
  "SHIPPING",
  "DELIVERED",
  "CANCELLED",
] as const satisfies readonly OrderStatus[];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "AWAITING_PAYMENT",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const satisfies readonly PaymentStatus[];

export const INITIAL_ORDER_STATUS_BY_PAYMENT_METHOD: Record<
  PaymentMethod,
  { orderStatus: OrderStatus; paymentStatus: PaymentStatus }
> = {
  COD: {
    orderStatus: "PENDING",
    paymentStatus: "UNPAID",
  },
  BANK_TRANSFER: {
    orderStatus: "AWAITING_PAYMENT",
    paymentStatus: "AWAITING_PAYMENT",
  },
};

export function getInitialOrderStatuses(paymentMethod: PaymentMethod): {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
} {
  return INITIAL_ORDER_STATUS_BY_PAYMENT_METHOD[paymentMethod];
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: "Thanh toán khi nhận hàng (COD)",
  BANK_TRANSFER: "Chuyển khoản ngân hàng",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Chờ xác nhận / Chờ giao hàng",
  AWAITING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  SHIPPING: "Đang giao hàng",
  DELIVERED: "Đã giao hàng",
  CANCELLED: "Đã hủy",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Chưa thanh toán",
  AWAITING_PAYMENT: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thanh toán thất bại",
  REFUNDED: "Đã hoàn tiền",
};

export const DEFAULT_SHIPPING_FEE = 25000;
export const FREE_SHIPPING_THRESHOLD = 300000;

export function calculateShippingFee(
  subtotal: number,
  freeShippingApplied = false
): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0 || freeShippingApplied || subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }
  return DEFAULT_SHIPPING_FEE;
}

export function generateOrderCode(date: Date = new Date()): string {
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError("Ngày tạo mã đơn không hợp lệ.");
  }
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");

  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let suffix = "";
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += ORDER_CODE_ALPHABET[bytes[i] % ORDER_CODE_ALPHABET.length];
  }

  return `${ORDER_CODE_PREFIX}${yyyy}${mm}${dd}-${suffix}`;
}

export function isValidOrderCode(code: string): boolean {
  if (typeof code !== "string") return false;
  return code === code.trim() && ORDER_CODE_REGEX.test(code);
}

export const DEFAULT_DEMO_BANK_CONFIG: BankTransferAccountInfo = {
  bankName: "Vietcombank - Ngân hàng TMCP Ngoại thương Việt Nam",
  bankCode: "VCB",
  accountNumber: "1029384756",
  accountHolder: "CONG TY TNHH BACH HOA TONG HOP NHU NGOC",
  branch: "Chi nhánh Tiền Giang",
};

export function getDemoBankConfig(): BankTransferAccountInfo {
  return {
    bankName:
      process.env.DEMO_BANK_NAME?.trim() ||
      process.env.NEXT_PUBLIC_DEMO_BANK_NAME?.trim() ||
      DEFAULT_DEMO_BANK_CONFIG.bankName,
    bankCode:
      process.env.DEMO_BANK_CODE?.trim() ||
      process.env.NEXT_PUBLIC_DEMO_BANK_CODE?.trim() ||
      DEFAULT_DEMO_BANK_CONFIG.bankCode,
    accountNumber:
      process.env.DEMO_BANK_ACCOUNT_NUMBER?.trim() ||
      process.env.NEXT_PUBLIC_DEMO_BANK_ACCOUNT_NUMBER?.trim() ||
      DEFAULT_DEMO_BANK_CONFIG.accountNumber,
    accountHolder:
      process.env.DEMO_BANK_ACCOUNT_HOLDER?.trim() ||
      process.env.NEXT_PUBLIC_DEMO_BANK_ACCOUNT_HOLDER?.trim() ||
      DEFAULT_DEMO_BANK_CONFIG.accountHolder,
    branch:
      process.env.DEMO_BANK_BRANCH?.trim() ||
      process.env.NEXT_PUBLIC_DEMO_BANK_BRANCH?.trim() ||
      DEFAULT_DEMO_BANK_CONFIG.branch,
  };
}

export const DEMO_BANK_CONFIG: BankTransferAccountInfo = DEFAULT_DEMO_BANK_CONFIG;

export function buildBankTransferInstruction(
  orderCode: string,
  amount: number
): BankTransferInstruction {
  const bank = getDemoBankConfig();
  return {
    ...bank,
    orderCode,
    amount,
    transferContent: orderCode,
  };
}

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && (PAYMENT_STATUSES as readonly string[]).includes(value);
}
