import type { ProductUnitKey } from "./product";

export type VoucherStatus = "VALID" | "EXPIRED" | "INELIGIBLE" | "NOT_FOUND";

export type VoucherDiscountType = "PERCENT" | "FIXED" | "FREE_SHIPPING";

export interface VoucherCartLine {
  productId: string;
  unit?: ProductUnitKey;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  category?: string;
}

export interface VoucherValidationInput {
  code: string;
  subtotal: number;
  shippingFee?: number;
  items?: VoucherCartLine[];
  userId?: string | null;
}

export interface VoucherValidationResult {
  valid: boolean;
  status: VoucherStatus;
  code: string;
  discountType?: VoucherDiscountType;
  discountValue?: number;
  discountAmount: number;
  shippingDiscount?: number;
  minOrderAmount?: number;
  message: string;
}

export interface VoucherAdapter {
  validateVoucher(input: VoucherValidationInput): Promise<VoucherValidationResult>;
}
