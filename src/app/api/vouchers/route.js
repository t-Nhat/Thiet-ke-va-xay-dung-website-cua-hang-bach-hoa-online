import { adminAccessError } from "@/lib/auth";
import { NextResponse } from "next/server";
import {
  listVouchersRepo,
  createVoucherRepo,
  updateVoucherRepo,
  deleteVoucherRepo,
  resetVouchersRepo,
  findVoucherByCodeRepo,
  evaluateVoucher,
} from "@/lib/dataStore";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const orderTotal = searchParams.get("orderTotal");
    const activeOnly = searchParams.get("activeOnly") === "true";

    // Optional inline check via GET /api/vouchers?code=...&orderTotal=...
    if (code) {
      const { voucher, source } = await findVoucherByCodeRepo(code);
      const evaluation = evaluateVoucher(voucher, orderTotal);
      return NextResponse.json({
        success: true,
        ...evaluation,
        source,
      });
    }

    const { data, source } = await listVouchersRepo();
    let result = data;

    if (activeOnly) {
      const now = new Date();
      result = data.filter((v) => {
        if (!v.isActive || v.usedCount >= v.usageLimit) return false;
        const start = new Date(`${v.startDate}T00:00:00`);
        const end = new Date(`${v.endDate}T23:59:59`);
        return now >= start && now <= end;
      });
    }

    return NextResponse.json({
      success: true,
      data: result,
      source,
    });
  } catch (error) {
    console.error("GET /api/vouchers error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const denied = await adminAccessError();
  if (denied) return denied;
  try {
    const body = await request.json();

    if (body.action === "reset") {
      const res = await resetVouchersRepo();
      return NextResponse.json({ success: true, data: res.data, source: res.source });
    }

    if (!body.code || !body.name) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã voucher hoặc tên chương trình." },
        { status: 400 }
      );
    }

    const res = await createVoucherRepo(body);
    return NextResponse.json({ success: true, data: res.data, source: res.source }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }
}

export async function PUT(request) {
  const denied = await adminAccessError();
  if (denied) return denied;
  try {
    const body = await request.json();
    const { id, code, ...updates } = body;
    const key = id || code;
    if (!key) {
      return NextResponse.json(
        { success: false, message: "Thiếu ID hoặc mã voucher cần cập nhật." },
        { status: 400 }
      );
    }

    const res = await updateVoucherRepo(key, { ...(code && id ? { code } : {}), ...updates });
    if (!res) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy voucher." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: res.data, source: res.source });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }
}

export async function DELETE(request) {
  const denied = await adminAccessError();
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");
    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {}
    }
    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu ID voucher." }, { status: 400 });
    }
    const res = await deleteVoucherRepo(id);
    return NextResponse.json(res);
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
}
