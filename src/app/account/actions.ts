"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/db/password.mjs";
import { currentUser, endSession, newSession, setSessionCookie } from "@/lib/auth";
import { shoppingReturnPath } from "@/lib/shopping-login";

function input(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function validPhone(phone: string) {
  return /^\+?[\d\s().-]+$/.test(phone) && /^\d{9,15}$/.test(phone.replace(/\D/g, ""));
}

export async function register(_: string, form: FormData) {
  const email = input(form, "email").trim().toLowerCase();
  const first = input(form, "firstName").trim();
  const last = input(form, "lastName").trim();
  const name = [last, first].join(" ");
  const phone = input(form, "phone").trim();
  const password = input(form, "password");
  if (!first || !last || name.length > 100) return "Vui lòng kiểm tra họ và tên.";
  if (!validPhone(phone)) return "Số điện thoại chưa hợp lệ.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return "Email chưa hợp lệ.";
  if (password.length < 8 || password.length > 128) return "Mật khẩu cần từ 8 đến 128 ký tự.";
  if (password !== input(form, "confirmPassword")) return "Mật khẩu xác nhận chưa khớp.";
  if (!form.has("agreed")) return "Vui lòng xác nhận điều khoản.";
  const session = newSession();
  try {
    await db.user.create({
      data: { name, phone, email, role: "CUSTOMER", passwordHash: await hashPassword(password), sessions: { create: session.data } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "Email đã được sử dụng.";
    }
    throw error;
  }
  await setSessionCookie(session.token, session.data.expiresAt);
  redirect(shoppingReturnPath(form.get("next")) ?? "/account");
}

export async function login(_: string, form: FormData) {
  const email = input(form, "email").trim().toLowerCase();
  const password = input(form, "password");
  const invalid = "Email hoặc mật khẩu chưa đúng.";
  if (!email || email.length > 254 || !password || password.length > 128) return invalid;
  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? "0".repeat(32) + ":" + "0".repeat(128));
  if (!user || !valid) return invalid;
  const session = newSession();
  await db.$transaction([
    db.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } }),
    db.session.create({ data: { userId: user.id, ...session.data } }),
  ]);
  await setSessionCookie(session.token, session.data.expiresAt);
  redirect(user.role === "ADMIN" ? "/admin" : shoppingReturnPath(form.get("next")) ?? "/account");
}

export async function logout() {
  await endSession();
  redirect("/account/login");
}

export async function updateProfile(_: string, form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/account/login");
  const name = input(form, "name").trim();
  const phone = input(form, "phone").trim();
  const address = input(form, "address").trim();
  const date = input(form, "birthDate");
  const birthDate = date ? new Date(date + "T00:00:00.000Z") : null;
  if (!name || name.length > 100 || !validPhone(phone) || address.length > 500) {
    return "Vui lòng kiểm tra tên, số điện thoại và địa chỉ.";
  }
  if (birthDate && (!Number.isFinite(birthDate.getTime()) || birthDate > new Date() || birthDate.toISOString().slice(0, 10) !== date)) {
    return "Ngày sinh chưa hợp lệ.";
  }
  await db.user.update({ where: { id: user.id }, data: { name, phone, address: address || null, birthDate } });
  revalidatePath("/account");
  return "Đã lưu thông tin tài khoản.";
}
