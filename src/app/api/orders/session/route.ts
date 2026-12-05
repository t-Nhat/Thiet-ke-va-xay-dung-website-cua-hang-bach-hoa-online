import { apiResponse } from "@/lib/api/http";
import { createGuestCookie, getOrderSession } from "@/lib/orders/session";

export function POST(request: Request) {
  return apiResponse(async () => {
    if (await getOrderSession(request)) return new Response(null, { status: 204 });
    return new Response(null, {
      status: 204,
      headers: { "Set-Cookie": createGuestCookie(request), "Cache-Control": "no-store" },
    });
  });
}
