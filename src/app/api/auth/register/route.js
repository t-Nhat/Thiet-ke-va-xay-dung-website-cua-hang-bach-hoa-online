import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/db/password.mjs";
import { db } from "@/lib/db";
import {
  ensurePostgresSchema,
  hasPostgresConfig,
  mapPgStoreAccountRow,
  startPgSession,
} from "@/lib/postgres";

export async function POST(request) {
  if (!hasPostgresConfig()) {
    return NextResponse.json(
      {
        success: false,
        message: "Chưa cấu hình DATABASE_URL cho PostgreSQL.",
      },
      { status: 503 }
    );
  }

  try {
    const pool = await ensurePostgresSchema();
    const body = await request.json();
    const { name, email, phone, password, address } = body;

    if (!email || !password || !name) {
      return NextResponse.json(
        { success: false, message: "Vui lòng điền đầy đủ họ tên, email và mật khẩu." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { rows: existing } = await pool.query(
      "SELECT id FROM store_accounts WHERE LOWER(email) = $1 LIMIT 1",
      [normalizedEmail]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { success: false, message: "Email này đã được đăng ký tài khoản. Vui lòng đăng nhập." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const id = `usr-${Date.now()}`;
    const trimmedName = name.trim();
    const trimmedPhone = phone ? phone.trim() : "";
    const trimmedAddress = address ? address.trim() : "";

    const { rows } = await pool.query(
      `INSERT INTO store_accounts (id, name, email, phone, role, address, member_level, points, password_hash)
       VALUES ($1, $2, $3, $4, 'customer', $5, 'Thành viên Mới', 50, $6)
       RETURNING *`,
      [id, trimmedName, normalizedEmail, trimmedPhone, trimmedAddress, passwordHash]
    );

    if (process.env.DATABASE_URL) {
      try {
        await db.user.upsert({
          where: { email: normalizedEmail },
          update: {},
          create: {
            id,
            name: trimmedName,
            email: normalizedEmail,
            phone: trimmedPhone,
            address: trimmedAddress || null,
            passwordHash,
            role: "CUSTOMER",
          },
        });
      } catch {
        // Prisma schema may not be initialized; store_accounts remains authoritative
      }
    }

    const created = rows[0];
    await startPgSession(created.id);

    return NextResponse.json({
      success: true,
      message: "Tạo tài khoản thành công! Tặng bạn 50 điểm tích lũy thành viên.",
      data: mapPgStoreAccountRow(created),
    });
  } catch (error) {
    console.error("PostgreSQL Register API error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Lỗi khi đăng ký tài khoản vào PostgreSQL." },
      { status: 500 }
    );
  }
}
