import type {
  VoucherAdapter,
  VoucherDiscountType,
  VoucherValidationInput,
  VoucherValidationResult,
} from "@/types/voucher";

interface VoucherDefinition {
  code: string;
  discountType: VoucherDiscountType;
  discountValue: number;
  minOrderAmount: number;
  expired?: boolean;
  description: string;
}

export const DEFAULT_VOUCHERS: Readonly<Record<string, VoucherDefinition>> = {
  NHUNGOC10: {
    code: "NHUNGOC10",
    discountType: "PERCENT",
    discountValue: 10,
    minOrderAmount: 0,
    description: "Giảm 10% giá trị đơn hàng",
  },
  GIAM20K: {
    code: "GIAM20K",
    discountType: "FIXED",
    discountValue: 20000,
    minOrderAmount: 100000,
    description: "Giảm 20.000₫ cho đơn từ 100.000₫",
  },
  NHUNGOC50K: {
    code: "NHUNGOC50K",
    discountType: "FIXED",
    discountValue: 50000,
    minOrderAmount: 300000,
    description: "Giảm 50.000₫ cho đơn từ 300.000₫",
  },
  TAPHOA20K: {
    code: "TAPHOA20K",
    discountType: "FIXED",
    discountValue: 20000,
    minOrderAmount: 150000,
    description: "Giảm trực tiếp 20.000₫ cho đơn hàng từ 150.000₫",
  },
  KHACHMOI50K: {
    code: "KHACHMOI50K",
    discountType: "FIXED",
    discountValue: 50000,
    minOrderAmount: 200000,
    description: "Ưu đãi khách mới, giảm 50.000₫ cho đơn từ 200.000₫",
  },
  FREESHIP: {
    code: "FREESHIP",
    discountType: "FREE_SHIPPING",
    discountValue: 0,
    minOrderAmount: 0,
    description: "Miễn phí vận chuyển",
  },
  EXPIRED10: {
    code: "EXPIRED10",
    discountType: "PERCENT",
    discountValue: 10,
    minOrderAmount: 0,
    expired: true,
    description: "Mã giảm giá đã hết hạn",
  },
  EXPIRED20: {
    code: "EXPIRED20",
    discountType: "FIXED",
    discountValue: 20000,
    minOrderAmount: 0,
    expired: true,
    description: "Mã giảm giá đã hết hạn",
  },
};

export class DefaultVoucherAdapter implements VoucherAdapter {
  async validateVoucher(
    input: VoucherValidationInput
  ): Promise<VoucherValidationResult> {
    const normalizedCode = (input.code ?? "").trim().toUpperCase();
    const subtotal = Number.isFinite(input.subtotal) ? input.subtotal : 0;
    const shippingFee =
      typeof input.shippingFee === "number" && Number.isFinite(input.shippingFee)
        ? Math.max(0, Math.round(input.shippingFee))
        : 0;

    if (!normalizedCode) {
      return {
        valid: false,
        status: "NOT_FOUND",
        code: "",
        discountAmount: 0,
        message: "Vui lòng nhập mã giảm giá.",
      };
    }

    const definition = DEFAULT_VOUCHERS[normalizedCode];
    if (!definition) {
      return {
        valid: false,
        status: "NOT_FOUND",
        code: normalizedCode,
        discountAmount: 0,
        message: `Mã giảm giá "${normalizedCode}" không tồn tại.`,
      };
    }

    if (definition.expired) {
      return {
        valid: false,
        status: "EXPIRED",
        code: definition.code,
        discountType: definition.discountType,
        discountValue: definition.discountValue,
        discountAmount: 0,
        minOrderAmount: definition.minOrderAmount,
        message: `Mã giảm giá "${definition.code}" đã hết hạn sử dụng.`,
      };
    }

    if (subtotal <= 0) {
      return {
        valid: false,
        status: "INELIGIBLE",
        code: definition.code,
        discountType: definition.discountType,
        discountValue: definition.discountValue,
        discountAmount: 0,
        minOrderAmount: definition.minOrderAmount,
        message: "Đơn hàng phải có giá trị lớn hơn 0₫ để áp dụng mã giảm giá.",
      };
    }

    if (subtotal < definition.minOrderAmount) {
      return {
        valid: false,
        status: "INELIGIBLE",
        code: definition.code,
        discountType: definition.discountType,
        discountValue: definition.discountValue,
        discountAmount: 0,
        minOrderAmount: definition.minOrderAmount,
        message: `Đơn hàng tối thiểu ${definition.minOrderAmount.toLocaleString("vi-VN")}₫ mới áp dụng được mã "${definition.code}".`,
      };
    }

    if (definition.discountType === "FREE_SHIPPING") {
      return {
        valid: true,
        status: "VALID",
        code: definition.code,
        discountType: "FREE_SHIPPING",
        discountValue: shippingFee,
        discountAmount: shippingFee,
        shippingDiscount: shippingFee,
        minOrderAmount: definition.minOrderAmount,
        message: "Áp dụng miễn phí vận chuyển thành công.",
      };
    }

    const rawDiscount =
      definition.discountType === "PERCENT"
        ? Math.round((subtotal * definition.discountValue) / 100)
        : definition.discountValue;
    const discountAmount = Math.min(Math.round(subtotal), Math.max(0, rawDiscount));

    return {
      valid: true,
      status: "VALID",
      code: definition.code,
      discountType: definition.discountType,
      discountValue: definition.discountValue,
      discountAmount,
      minOrderAmount: definition.minOrderAmount,
      message: `Áp dụng mã "${definition.code}" thành công (${definition.description}).`,
    };
  }
}

interface VoucherGlobalState {
  adapter: VoucherAdapter;
}

const VOUCHER_GLOBAL_SYMBOL = Symbol.for("__bachhoanhungoc_voucher_adapter__");

function getVoucherState(): VoucherGlobalState {
  const globalStore = globalThis as Record<
    symbol,
    VoucherGlobalState | undefined
  >;
  let state = globalStore[VOUCHER_GLOBAL_SYMBOL];
  if (!state) {
    state = { adapter: new DefaultVoucherAdapter() };
    globalStore[VOUCHER_GLOBAL_SYMBOL] = state;
  }
  return state;
}

export function getVoucherAdapter(): VoucherAdapter {
  return getVoucherState().adapter;
}

export function setVoucherAdapter(adapter: VoucherAdapter): void {
  getVoucherState().adapter = adapter;
}

export function setVoucherAdapterForTest(adapter: VoucherAdapter): void {
  getVoucherState().adapter = adapter;
}

export function resetVoucherAdapterForTest(): void {
  getVoucherState().adapter = new DefaultVoucherAdapter();
}

export async function validateVoucher(
  input: VoucherValidationInput
): Promise<VoucherValidationResult> {
  return getVoucherAdapter().validateVoucher(input);
}
