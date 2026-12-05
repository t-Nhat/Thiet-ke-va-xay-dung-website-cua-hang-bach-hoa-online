import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { createProduct, listProducts } from "@/lib/products/repository";

export function GET(request: Request) {
  return apiResponse(async () => {
    const params = new URL(request.url).searchParams;
    const includeInactive = params.get("includeInactive") === "true";
    if (includeInactive) await requireStaff(request);
    return Response.json(await listProducts(params, includeInactive));
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    await requireStaff(request);
    return Response.json(await createProduct(await readJsonObject(request)), { status: 201 });
  });
}
