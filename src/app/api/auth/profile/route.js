import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ensurePostgresSchema,
  hasPostgresConfig,
  mapPgStoreAccountRow,
} from "@/lib/postgres";

export async function PUT(request) {
  if (!hasPostgresConfig()) {
    return NextResponse.json(
      { success: false, message: "Chưa cấu hình DATABASE_URL cho PostgreSQL." },
      { status: 503 }
    );
  }

  try {
    const actor = await currentUser();
    if (!actor) return NextResponse.json({ success: false }, { status: 401 });

    const pool = await ensurePostgresSchema();
    const body = await request.json();
    const { id, email, name, phone, address, points, memberLevel } = body;

    if (
      actor.role !== "ADMIN" &&
      ((id && id !== actor.id) || (email && email.trim().toLowerCase() !== actor.email))
    ) {
      return NextResponse.json({ success: false }, { status: 403 });
    }

    if (!id && !email) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin nhận diện tài khoản (id hoặc email)." },
        { status: 400 }
      );
    }

    let existingRow = null;
    if (id) {
      const res = await pool.query("SELECT * FROM store_accounts WHERE id = $1 LIMIT 1", [id]);
      existingRow = res.rows[0] || null;
    }
    if (!existingRow && email) {
      const res = await pool.query(
        "SELECT * FROM store_accounts WHERE LOWER(email) = $1 LIMIT 1",
        [email.trim().toLowerCase()]
      );
      existingRow = res.rows[0] || null;
    }

    if (!existingRow) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy người dùng trong PostgreSQL." },
        { status: 404 }
      );
    }

    const nextName = name ? name.trim() : existingRow.name;
    const nextPhone = phone ? phone.trim() : existingRow.phone;
    const nextAddress = address !== undefined ? String(address).trim() : existingRow.address;
    const nextPoints =
      actor.role === "ADMIN" && typeof points === "number" ? points : existingRow.points;
    const nextMemberLevel =
      actor.role === "ADMIN" && memberLevel ? memberLevel : existingRow.member_level;

    const { rows } = await pool.query(
      `UPDATE store_accounts
       SET name = $2, phone = $3, address = $4, points = $5, member_level = $6, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [existingRow.id, nextName, nextPhone, nextAddress, nextPoints, nextMemberLevel]
    );

    if (process.env.DATABASE_URL) {
      try {
        await db.user.updateMany({
          where: { email: existingRow.email },
          data: { name: nextName, phone: nextPhone, address: nextAddress || null },
        });
      } catch {}
    }

    return NextResponse.json({
      success: true,
      message: "Cập nhật hồ sơ thành công!",
      data: mapPgStoreAccountRow(rows[0]),
    });
  } catch (error) {
    console.error("PostgreSQL Profile update error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Lỗi khi cập nhật hồ sơ." },
      { status: 500 }
    );
  }
}
