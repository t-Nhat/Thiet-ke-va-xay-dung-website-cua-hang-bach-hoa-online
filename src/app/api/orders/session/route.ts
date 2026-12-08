import { apiResponse } from "@/lib/api/http";
import { requireCustomerOrderSession } from "@/lib/orders/session";

export function POST(request: Request) {
  return apiResponse(async () => {
    await requireCustomerOrderSession(request);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  });
}
