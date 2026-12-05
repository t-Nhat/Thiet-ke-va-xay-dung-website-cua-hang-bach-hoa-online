import { NextResponse, type NextRequest } from "next/server";
import { sessionCookie, sessionUser } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  // Only enforce strict server-cookie redirect when explicitly enabled with Prisma Postgres
  if (process.env.ENFORCE_PRISMA_ADMIN_PROXY !== "true" || !process.env.DATABASE_URL) {
    return NextResponse.next();
  }
  const user = await sessionUser(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.redirect(new URL("/account/login", request.url));
  if (user.role !== "ADMIN") {
    return new NextResponse("Bạn không có quyền truy cập trang quản trị.", { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
