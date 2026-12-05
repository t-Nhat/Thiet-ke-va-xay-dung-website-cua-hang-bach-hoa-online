import { NextResponse } from "next/server";
import { findVoucherByCodeRepo, evaluateVoucher } from "@/lib/dataStore";

export async function POST(request) {
  try {
    const body = await request.json();
    const { code, orderTotal = 0 } = body;

    if (!code || !String(code).trim()) {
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
  } catch (error) {
    console.error("POST /api/vouchers/check error:", error);
    return NextResponse.json(
      { success: false, valid: false, message: error.message },
      { status: 500 }
    );
  }
}

export async function GET(request) {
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
  } catch (error) {
    return NextResponse.json(
      { success: false, valid: false, message: error.message },
      { status: 500 }
    );
  }
}
