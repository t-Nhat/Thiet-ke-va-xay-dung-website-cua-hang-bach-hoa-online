import { createHash } from "node:crypto";
import { getSessionFromRequest } from "@/lib/adapters/auth";
import { ApiError, requireSession } from "@/lib/api/http";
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

export async function requireCustomerOrderSession(request: Request): Promise<SessionUser> {
  const session = await requireSession(request);
  if (session.role !== "customer") {
    throw new ApiError(403, "FORBIDDEN", "Chỉ tài khoản khách hàng mới có thể đặt hàng.");
  }
  return session;
}

export function canAccessStoreOrder(order: Record<string, unknown>, session: SessionUser): boolean {
  if (session.role === "admin" || session.role === "staff") return true;
  if (typeof order.customerId === "string") return order.customerId === session.userId;
  const recipient = order.recipientInfo as { senderEmail?: unknown } | undefined;
  const email = session.email?.trim().toLowerCase();
  return Boolean(email && typeof recipient?.senderEmail === "string" && recipient.senderEmail.trim().toLowerCase() === email);
}
