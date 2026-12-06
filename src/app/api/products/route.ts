import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { isPgConfigured } from "@/lib/db/client";
import { createProduct, listProducts } from "@/lib/products/repository";
import { DEFAULT_GROCERY_PRODUCTS } from "@/data/groceryData";

export function GET(request: Request) {
  return apiResponse(async () => {
    const params = new URL(request.url).searchParams;
    const includeInactive = params.get("includeInactive") === "true";
    const allowFallback = params.get("fallback") === "1";

    if (includeInactive) await requireStaff(request);

    if (allowFallback && !isPgConfigured()) {
      return Response.json({
        data: DEFAULT_GROCERY_PRODUCTS,
        items: DEFAULT_GROCERY_PRODUCTS,
        total: DEFAULT_GROCERY_PRODUCTS.length,
        source: "fallback_defaults",
      });
    }

    return Response.json(await listProducts(params, includeInactive));
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    await requireStaff(request);
    return Response.json(await createProduct(await readJsonObject(request)), { status: 201 });
  });
}
