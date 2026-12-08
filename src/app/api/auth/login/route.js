import { NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/db/password.mjs";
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
    const { email, password } = body;

    if (!email) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập địa chỉ email." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { rows } = await pool.query(
      "SELECT * FROM store_accounts WHERE LOWER(email) = $1 LIMIT 1",
      [normalizedEmail]
    );
    let userRow = rows[0] || null;

    // Also support Prisma-registered users if migrated
    if (!userRow && process.env.DATABASE_URL) {
      try {
        const prismaUser = await db.user.findUnique({ where: { email: normalizedEmail } });
        if (prismaUser) {
          const role = prismaUser.role === "ADMIN" ? "admin" : "customer";
          const memberLevel =
            role === "admin" ? "Kim Cương (Quản trị)" : "Thành viên Mới";
          const inserted = await pool.query(
            `INSERT INTO store_accounts (id, name, email, phone, role, address, member_level, points, password_hash)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone, address = EXCLUDED.address
             RETURNING *`,
            [
              prismaUser.id,
              prismaUser.name,
              prismaUser.email,
              prismaUser.phone || "",
              role,
              prismaUser.address || "",
              memberLevel,
              50,
              prismaUser.passwordHash,
            ]
          );
          userRow = inserted.rows[0] || null;
        }
      } catch {
        // Prisma schema may not be initialized; rely on store_accounts
      }
    }

    if (userRow && String(userRow.role).toLowerCase() === "admin") {
      const account = process.env.DATABASE_URL
        ? await db.user.findUnique({ where: { email: normalizedEmail } })
        : null;
      if (account?.role !== "ADMIN") {
        userRow = null;
      } else {
        userRow = { ...userRow, password_hash: account.passwordHash };
      }
    }

    const storedHash = userRow?.password_hash ?? "";
    const hashed = /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(storedHash);
    const valid =
      userRow &&
      typeof password === "string" &&
      password.length > 0 &&
      (hashed ? await verifyPassword(password, storedHash) : storedHash === password);

    if (!valid) {
      return NextResponse.json(
        { success: false, message: "Email hoặc mật khẩu chưa đúng." },
        { status: 401 }
      );
    }

    if (!hashed) {
      await pool.query(
        "UPDATE store_accounts SET password_hash = $2, updated_at = NOW() WHERE id = $1",
        [userRow.id, await hashPassword(password)]
      );
    }

    await startPgSession(userRow.id);

    return NextResponse.json({
      success: true,
      message: `Chào mừng ${userRow.name} trở lại!`,
      data: mapPgStoreAccountRow(userRow),
    });
  } catch (error) {
    console.error("PostgreSQL Login API error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Lỗi khi đăng nhập với PostgreSQL." },
      { status: 500 }
    );
  }
}
