import { createHash, randomBytes } from "node:crypto";
import { getSessionFromRequest } from "@/lib/adapters/auth";
import { ApiError } from "@/lib/api/http";
import type { SessionUser } from "@/types/auth";

const cookieName = "nhungoc_guest_order";

export async function getOrderSession(request: Request): Promise<SessionUser | null> {
  const session = await getSessionFromRequest(request);
  if (session) return session;
  const cookie = request.headers.get("cookie")?.split(";").map((value) => value.trim())
    .find((value) => value.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  return { userId: `guest:${hash}`, role: "customer" };
}

export async function requireOrderSession(request: Request): Promise<SessionUser> {
  const session = await getOrderSession(request);
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Vui lòng bắt đầu phiên đặt hàng.");
  return session;
}

export function createGuestCookie(request: Request): string {
  const token = randomBytes(32).toString("hex");
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${cookieName}=${token}; Path=/api/orders; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
}
