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
    const isDefaultAdmin =
      normalizedEmail === "admin@bachhoanhungoc.com" &&
      ["admin", "admin123", "123456"].includes(password);
    const isDefaultCustomer =
      normalizedEmail === "khachhang@bachhoanhungoc.com" &&
      ["123", "123456"].includes(password);
    if (process.env.NODE_ENV === "production" && (isDefaultAdmin || isDefaultCustomer)) {
      return NextResponse.json(
        { success: false, message: "Email hoặc mật khẩu chưa đúng." },
        { status: 401 }
      );
    }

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

    if (!userRow) {
      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const configuredAdminPassword = process.env.ADMIN_PASSWORD;
      const isConfiguredAdmin =
        Boolean(configuredAdminEmail && configuredAdminPassword) &&
        normalizedEmail === configuredAdminEmail &&
        password === configuredAdminPassword;

      if (isDefaultAdmin || isConfiguredAdmin) {
        const inserted = await pool.query(
          `INSERT INTO store_accounts (id, name, email, phone, role, address, member_level, points, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
           RETURNING *`,
          [
            `usr-admin-${Date.now()}`,
            "Quản Trị Viên Bách Hóa Online",
            normalizedEmail,
            "0909123456",
            "admin",
            "Cửa Hàng Bách Hóa Online, TP. Mỹ Tho, Tiền Giang",
            "Kim Cương (Quản trị)",
            9999,
            await hashPassword(password),
          ]
        );
        userRow = inserted.rows[0];
      } else if (isDefaultCustomer) {
        const inserted = await pool.query(
          `INSERT INTO store_accounts (id, name, email, phone, role, address, member_level, points, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (email) DO NOTHING
           RETURNING *`,
          [
            "usr-customer",
            "Nguyễn Văn Tuấn",
            "khachhang@bachhoanhungoc.com",
            "0908123456",
            "customer",
            "125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang",
            "Thành viên Thân Thiết",
            450,
            await hashPassword(password),
          ]
        );
        userRow = inserted.rows[0] || null;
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
