import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { isPgConfigured } from "@/lib/db/client";
import { createProduct, listProducts } from "@/lib/products/repository";
import { DEFAULT_GROCERY_PRODUCTS, sanitizeProductsList } from "@/data/groceryData";
import { connectToDatabase } from "@/lib/mongodb";
import ProductModel from "@/models/Product";

export function GET(request: Request) {
  return apiResponse(async () => {
    const params = new URL(request.url).searchParams;
    const includeInactive = params.get("includeInactive") === "true";
    const allowFallback = params.get("fallback") === "1";

    if (includeInactive) await requireStaff(request);

    if (allowFallback && !isPgConfigured()) {
      if (process.env.MONGODB_URI) {
        try {
          await connectToDatabase();
          const docs = await ProductModel.find().sort({ createdAt: -1 });
          if (docs.length > 0) {
            const list = sanitizeProductsList(
              docs.map((p: { _id: { toString(): string }; toObject(): object }) => ({
                id: p._id.toString(),
                ...p.toObject(),
              }))
            );
            return Response.json({ data: list, items: list, total: list.length, source: "mongodb" });
          }
        } catch {
          // Fall back to curated defaults
        }
      }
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
