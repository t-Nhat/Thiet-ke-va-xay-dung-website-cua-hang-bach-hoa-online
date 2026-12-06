import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export const sessionCookie = "nhungoc_session";
export const publicProfile = {
  id: true,
  email: true,
  name: true,
  phone: true,
  address: true,
  birthDate: true,
  role: true,
} as const;

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function newSession() {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  return { token, data: { tokenHash: digest(token), expiresAt } };
}

export async function setSessionCookie(token: string, expires: Date) {
  (await cookies()).set(sessionCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function sessionUser(token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  try {
    if (!process.env.DATABASE_URL) {
      const { findMongoSession } = await import("./mongoSession");
      const user = await findMongoSession(digest(token));
      if (!user) return null;
      return { ...user, id: String(user.id), email: String(user.email), name: String(user.name) };
    }
    const session = await db.session.findFirst({
      where: { tokenHash: digest(token), expiresAt: { gt: new Date() } },
      select: { user: { select: publicProfile } },
    });
    return session?.user ?? null;
  } catch {
    return null;
  }
}

export async function currentUser() {
  return sessionUser((await cookies()).get(sessionCookie)?.value);
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token && process.env.DATABASE_URL) {
    try {
      await db.session.deleteMany({ where: { tokenHash: digest(token) } });
    } catch {}
  }
  if (token && !process.env.DATABASE_URL) {
    try {
      const { revokeMongoSession } = await import("./mongoSession");
      await revokeMongoSession(digest(token));
    } catch {}
  }
  jar.delete(sessionCookie);
}

export async function adminAccessError() {
  if (
    !process.env.DATABASE_URL &&
    !process.env.MONGODB_URI &&
    process.env.NODE_ENV !== "production"
  ) {
    return null;
  }
  const user = await currentUser();
  if (user?.role === "ADMIN") return null;
  return Response.json(
    { success: false, error: "Yêu cầu quyền quản trị." },
    { status: user ? 403 : 401 }
  );
}
