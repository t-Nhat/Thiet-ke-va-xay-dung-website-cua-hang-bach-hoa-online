import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { deleteProduct, readProduct, updateProduct } from "@/lib/products/repository";

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: Context) {
  return apiResponse(async () => {
    const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "true";
    if (includeInactive) await requireStaff(request);
    return Response.json(await readProduct((await params).id, includeInactive));
  });
}

export function PATCH(request: Request, { params }: Context) {
  return apiResponse(async () => {
    await requireStaff(request);
    return Response.json(await updateProduct((await params).id, await readJsonObject(request)));
  });
}

export const PUT = PATCH;

export function DELETE(request: Request, { params }: Context) {
  return apiResponse(async () => {
    await requireStaff(request);
    await deleteProduct((await params).id);
    return new Response(null, { status: 204 });
  });
}
