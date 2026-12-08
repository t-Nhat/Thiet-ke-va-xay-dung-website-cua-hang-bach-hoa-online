import { NextResponse, type NextRequest } from "next/server";
import { sessionCookie, sessionUser } from "@/lib/auth";
import { shoppingLoginUrl } from "@/lib/shopping-login";

export async function proxy(request: NextRequest) {
  const user = await sessionUser(request.cookies.get(sessionCookie)?.value);
  const { pathname, search } = request.nextUrl;
  const adminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  if (!user) {
    const login = adminRoute ? "/account/login" : shoppingLoginUrl(pathname + search);
    return NextResponse.redirect(new URL(login, request.url));
  }
  if (adminRoute ? user.role !== "ADMIN" : user.role !== "CUSTOMER") {
    const message = adminRoute ? "Bạn không có quyền truy cập trang quản trị." : "Giỏ hàng và thanh toán dành cho tài khoản khách hàng.";
    return new NextResponse(message, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/cart", "/checkout/:path*"] };
