import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { createOrder, listOrders } from "@/lib/orders/repository";
import { requireOrderSession } from "@/lib/orders/session";

export function GET(request: Request) {
  return apiResponse(async () => {
    const all = new URL(request.url).searchParams.get("all") === "true";
    const actor = await (all ? requireStaff(request) : requireOrderSession(request));
    return Response.json(await listOrders(actor, all), { headers: { "Cache-Control": "no-store" } });
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    const actor = await requireOrderSession(request);
    const result = await createOrder(await readJsonObject(request), actor, request.headers.get("Idempotency-Key"));
    return Response.json(result.order, {
      status: result.replayed ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  });
}
