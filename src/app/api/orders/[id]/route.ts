import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { readOrder, updateOrderStatus } from "@/lib/orders/repository";
import { requireOrderSession } from "@/lib/orders/session";

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: Context) {
  return apiResponse(async () => {
    const actor = await requireOrderSession(request);
    return Response.json(await readOrder((await params).id, actor), { headers: { "Cache-Control": "no-store" } });
  });
}

export function PATCH(request: Request, { params }: Context) {
  return apiResponse(async () => {
    const actor = await requireStaff(request);
    return Response.json(await updateOrderStatus((await params).id, await readJsonObject(request), actor), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}

export const PUT = PATCH;
