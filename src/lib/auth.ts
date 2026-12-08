import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { findPgSessionUser, hasPostgresConfig, revokePgSession } from "@/lib/postgres";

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
  const tokenHash = digest(token);

  if (process.env.DATABASE_URL) {
    try {
      const session = await db.session.findFirst({
        where: { tokenHash, expiresAt: { gt: new Date() } },
        select: { user: { select: publicProfile } },
      });
      if (session?.user) return session.user;
    } catch {
      // Fall through to pg store_sessions if Prisma sessions table is not initialized
    }
  }

  if (hasPostgresConfig()) {
    const pgUser = await findPgSessionUser(tokenHash);
    if (pgUser?.role === "ADMIN") {
      if (!process.env.DATABASE_URL) return null;
      const account = await db.user.findUnique({ where: { email: pgUser.email }, select: publicProfile });
      return account?.role === "ADMIN" ? account : null;
    }
    if (pgUser) return pgUser;
  }

  return null;
}

export async function currentUser() {
  return sessionUser((await cookies()).get(sessionCookie)?.value);
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) {
    const tokenHash = digest(token);
    if (process.env.DATABASE_URL) {
      try {
        await db.session.deleteMany({ where: { tokenHash } });
      } catch {}
    }
    if (hasPostgresConfig()) {
      await revokePgSession(tokenHash);
    }
  }
  jar.delete(sessionCookie);
}

export async function adminAccessError() {
  const user = await currentUser();
  if (user?.role === "ADMIN") return null;
  return Response.json(
    { success: false, error: "Yêu cầu quyền quản trị." },
    { status: user ? 403 : 401 }
  );
}
