import { NextResponse } from "next/server";
import { apiResponse, invalidInput, readJsonObject } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/adapters/auth";
import { getVoucherAdapter } from "@/lib/adapters/voucher";
import { calculateShippingFee } from "@/lib/constants/order";
import { findVoucherByCodeRepo, evaluateVoucher } from "@/lib/dataStore";
import type { VoucherCartLine } from "@/types/voucher";

export function POST(request: Request) {
  return apiResponse(async () => {
    const body = await readJsonObject(request);
    const code = typeof body.code === "string" ? body.code.trim() : "";

    // Branch A: Nhat cart-line voucher validator ({ code, items })
    if (Array.isArray(body.items)) {
      if (!code || code.length > 64 || body.items.length > 200) {
        throw invalidInput("Mã giảm giá hoặc giỏ hàng không hợp lệ.");
      }
      const items: VoucherCartLine[] = body.items.map((item) => {
        if (!item || typeof item !== "object") {
          throw invalidInput("Dòng giỏ hàng không hợp lệ.");
        }
        const raw = item as Record<string, unknown>;
        const productId = raw.productId;
        const quantity = raw.quantity;
        const unitPrice = raw.unitPrice;
        if (
          typeof productId !== "string" ||
          !productId ||
          typeof quantity !== "number" ||
          !Number.isSafeInteger(quantity) ||
          quantity <= 0 ||
          typeof unitPrice !== "number" ||
          !Number.isSafeInteger(unitPrice) ||
          unitPrice < 0 ||
          !Number.isSafeInteger(quantity * unitPrice)
        ) {
          throw invalidInput("Dòng giỏ hàng không hợp lệ.");
        }
        return {
          productId,
          quantity,
          unitPrice,
          lineTotal: quantity * unitPrice,
          unit: typeof raw.unit === "string" ? raw.unit : undefined,
          category: typeof raw.category === "string" ? raw.category : undefined,
        };
      });
      const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
      if (!Number.isSafeInteger(subtotal)) {
        throw invalidInput("Giá trị giỏ hàng vượt quá giới hạn.");
      }
      const user = await getSessionFromRequest(request);
      const shippingFee = calculateShippingFee(subtotal);
      const adapterResult = await getVoucherAdapter().validateVoucher({
        code,
        subtotal,
        items,
        shippingFee,
        userId: user?.userId,
      });

      if (!adapterResult.valid && adapterResult.status === "NOT_FOUND") {
        const { voucher } = await findVoucherByCodeRepo(code);
        if (voucher) {
          const ev = evaluateVoucher(voucher, subtotal);
          const discountType =
            voucher.type === "percent"
              ? "PERCENT"
              : voucher.type === "freeship"
              ? "FREE_SHIPPING"
              : "FIXED";
          const shippingDiscount = voucher.type === "freeship" && ev.valid ? shippingFee : 0;
          const discountAmount = voucher.type === "freeship" ? shippingDiscount : ev.discount || 0;
          const status = ev.valid
            ? "VALID"
            : ev.reason === "EXPIRED"
            ? "EXPIRED"
            : "INELIGIBLE";
          return Response.json({
            valid: ev.valid,
            status,
            code: voucher.code,
            discountType,
            discountValue: voucher.value || 0,
            discountAmount,
            ...(shippingDiscount > 0 ? { shippingDiscount } : {}),
            minOrderAmount: voucher.minOrder || 0,
            message: ev.message,
          });
        }
      }

      return Response.json(adapterResult);
    }

    // Branch B: Quoc Homepage / OrderTotal voucher validator ({ code, orderTotal })
    if (!code) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          discount: 0,
          message: "Vui lòng nhập mã giảm giá.",
        },
        { status: 400 }
      );
    }

    const orderTotal = Number(body.orderTotal || 0);
    const { voucher, source } = await findVoucherByCodeRepo(code);
    const evaluation = evaluateVoucher(voucher, orderTotal);

    return NextResponse.json({
      success: true,
      ...evaluation,
      source,
    });
  });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code") || "";
    const orderTotal = Number(searchParams.get("orderTotal") || 0);

    if (!code.trim()) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          discount: 0,
          message: "Vui lòng nhập mã giảm giá.",
        },
        { status: 400 }
      );
    }

    const { voucher, source } = await findVoucherByCodeRepo(code);
    const evaluation = evaluateVoucher(voucher, orderTotal);

    return NextResponse.json({
      success: true,
      ...evaluation,
      source,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi kiểm tra mã.";
    return NextResponse.json(
      { success: false, valid: false, message },
      { status: 500 }
    );
  }
}
