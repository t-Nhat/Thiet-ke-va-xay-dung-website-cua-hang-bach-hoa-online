import { hashPassword, verifyPassword } from "@/lib/db/password.mjs";
import { startMongoSession } from "@/lib/mongoSession";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(request) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const { email, password } = body;

    if (!email) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập địa chỉ email." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const configuredAdminPassword = process.env.ADMIN_PASSWORD;
      const isDefaultAdmin =
        normalizedEmail === "admin@bachhoanhungoc.com" &&
        ["admin", "admin123", "123456"].includes(password);
      const isConfiguredAdmin =
        Boolean(configuredAdminEmail && configuredAdminPassword) &&
        normalizedEmail === configuredAdminEmail &&
        password === configuredAdminPassword;

      if (isDefaultAdmin || isConfiguredAdmin) {
        user = await User.create({
          name: "Quản Trị Viên Bách Hóa Online",
          email: normalizedEmail,
          phone: "0909123456",
          role: "admin",
          address: "Cửa Hàng Bách Hóa Online, TP. Mỹ Tho, Tiền Giang",
          memberLevel: "Kim Cương (Quản trị)",
          points: 9999,
          password: await hashPassword(password),
        });
      } else if (
        normalizedEmail === "khachhang@bachhoanhungoc.com" &&
        ["123", "123456"].includes(password)
      ) {
        user = await User.create({
          name: "Nguyễn Văn Tuấn",
          email: "khachhang@bachhoanhungoc.com",
          phone: "0908123456",
          role: "customer",
          address: "125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang",
          memberLevel: "Thành viên Thân Thiết",
          points: 450,
          password: await hashPassword(password),
        });
      }
    }

    const hashed = /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(user?.password ?? "");
    const valid =
      user &&
      typeof password === "string" &&
      password.length > 0 &&
      (hashed ? await verifyPassword(password, user.password) : user.password === password);
    if (!valid) {
      return NextResponse.json(
        { success: false, message: "Email hoặc mật khẩu chưa đúng." },
        { status: 401 }
      );
    }
    if (!hashed) {
      await User.updateOne(
        { _id: user._id, password: user.password },
        { $set: { password: await hashPassword(password) } }
      );
    }
    if (!process.env.DATABASE_URL) await startMongoSession(user._id);

    const safeUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      address: user.address,
      memberLevel: user.memberLevel,
      points: user.points,
    };

    return NextResponse.json({
      success: true,
      message: `Chào mừng ${user.name} trở lại!`,
      data: safeUser,
    });
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Lỗi khi đăng nhập vào database." },
      { status: 500 }
    );
  }
}
