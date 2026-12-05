import { getDbExecutor, type DbExecutor } from "@/lib/db/client";
import { ensureDatabaseReady, toVietnameseSlug } from "@/lib/db/schema";
import { invalidInput, notFound } from "@/lib/api/http";
import { getCanonicalProductId, type ProductListResponse, type ProductSortOption, type ProductVariant, type StoreProduct } from "@/types/product";

const numericColumns = {
  price: "price",
  originalPrice: "original_price",
  discountPercent: "discount_percent",
  soldCount: "sold_count",
  stock: "stock",
  totalStock: "total_stock",
} as const;

const textColumns = {
  name: "name",
  image: "image",
  category: "category",
  brand: "brand",
  sku: "sku",
  description: "description",
  unit: "unit",
  defaultUnit: "default_unit",
} as const;

const selectProduct = `
  id, slug, name, price, image, category, brand, sku, description, unit,
  original_price AS "originalPrice", discount_percent AS "discountPercent",
  sold_count AS "soldCount", total_stock AS "totalStock", stock,
  default_unit AS "defaultUnit", variants, is_active AS "isActive",
  created_at AS "createdAt", updated_at AS "updatedAt"
`;

const sortOrders: Record<ProductSortOption, string> = {
  default: "name ASC, id ASC",
  "price-asc": "price ASC, id ASC",
  "price-desc": "price DESC, id ASC",
  "name-asc": "name ASC, id ASC",
  "name-desc": "name DESC, id ASC",
  newest: "created_at DESC, id ASC",
};

export async function getStoreDatabase(): Promise<DbExecutor> {
  const db = getDbExecutor();
  await ensureDatabaseReady(db);
  return db;
}

function numericValue(value: unknown, key: string, max = 2147483647): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
    throw invalidInput(`Giá trị ${key} phải là số nguyên từ 0 đến ${max}.`);
  }
  return value;
}

function textValue(value: unknown, key: string, max = 255): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw invalidInput(`Giá trị ${key} không hợp lệ.`);
  }
  return value.trim();
}

function parseVariants(value: unknown): ProductVariant[] {
  if (!Array.isArray(value) || value.length > 50) throw invalidInput("Danh sách đơn vị bán không hợp lệ.");
  const units = new Set<string>();
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw invalidInput("Đơn vị bán không hợp lệ.");
    }
    const variant = entry as Record<string, unknown>;
    const unit = textValue(variant.unit, "unit", 60);
    if (units.has(unit)) throw invalidInput("Đơn vị bán bị trùng.");
    units.add(unit);
    const result: ProductVariant = {
      unit,
      label: textValue(variant.label, "label"),
      price: numericValue(variant.price, "price"),
    };
    for (const key of ["originalPrice", "stock", "multiplier"] as const) {
      if (variant[key] !== undefined) result[key] = numericValue(variant[key], key);
    }
    if (result.multiplier === 0) throw invalidInput("Hệ số đơn vị bán phải lớn hơn 0.");
    return result;
  });
}

function productValues(body: Record<string, unknown>, create: boolean): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(textColumns)) {
    const value = body[key];
    if (value === undefined && !(create && (key === "name" || key === "image"))) continue;
    const required = key === "name" || key === "image";
    values[column] = value === null && !required
      ? null
      : textValue(value, key, key === "image" || key === "description" ? 5000 : 255);
  }
  for (const [key, column] of Object.entries(numericColumns)) {
    const value = body[key];
    if (value === undefined && !(create && key === "price")) continue;
    values[column] = value === null && (key === "originalPrice" || key === "discountPercent")
      ? null
      : numericValue(value, key, key === "discountPercent" ? 100 : undefined);
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") throw invalidInput("Trạng thái sản phẩm không hợp lệ.");
    values.is_active = body.isActive;
  }
  if (body.variants !== undefined) {
    const variants = parseVariants(body.variants);
    values.variants = JSON.stringify(variants);
  }
  if (body.slug !== undefined || create) {
    const slug = toVietnameseSlug(textValue(body.slug === undefined ? body.name : body.slug, "slug"));
    if (!slug) throw invalidInput("Đường dẫn sản phẩm không hợp lệ.");
    values.slug = slug;
  }
  if (values.stock !== undefined && values.total_stock === undefined) values.total_stock = values.stock;
  if (values.total_stock !== undefined && values.stock === undefined) values.stock = values.total_stock;
  return values;
}

function positiveParam(params: URLSearchParams, key: string, fallback: number, max: number) {
  const raw = params.get(key);
  if (raw === null) return fallback;
  const value = /^\d+$/.test(raw) ? numericValue(Number(raw), key, max) : 0;
  if (value === 0) throw invalidInput(`Tham số ${key} không hợp lệ.`);
  return value;
}

export async function listProducts(params: URLSearchParams, includeInactive: boolean): Promise<ProductListResponse> {
  const page = positiveParam(params, "page", 1, 1000000);
  const limit = positiveParam(params, "limit", 50, 100);
  const sort = params.get("sort") ?? "default";
  if (!Object.hasOwn(sortOrders, sort)) throw invalidInput("Cách sắp xếp không hợp lệ.");
  const conditions = includeInactive ? [] : ["is_active = TRUE"];
  const values: unknown[] = [];
  const search = (params.get("q") ?? params.get("search"))?.trim();
  if (search) {
    if (search.length > 255) throw invalidInput("Từ khóa tìm kiếm vượt quá 255 ký tự.");
    const nameIndex = values.push(`%${search}%`);
    const slugIndex = values.push(`%${toVietnameseSlug(search) || search}%`);
    conditions.push(`(name ILIKE $${nameIndex} OR slug ILIKE $${slugIndex} OR sku ILIKE $${nameIndex})`);
  }
  for (const key of ["category", "brand"] as const) {
    const value = params.get(key)?.trim();
    if (value) conditions.push(`${key} = $${values.push(value)}`);
  }
  for (const [key, comparison] of [["minPrice", ">="], ["maxPrice", "<="]] as const) {
    const raw = params.get(key);
    if (raw !== null) {
      if (!/^\d+$/.test(raw)) throw invalidInput(`Tham số ${key} không hợp lệ.`);
      conditions.push(`price ${comparison} $${values.push(numericValue(Number(raw), key))}`);
    }
  }
  if (params.get("inStock") === "true") conditions.push("stock > 0");
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const db = await getStoreDatabase();
  const items = await db.query<StoreProduct>(
    `SELECT ${selectProduct} FROM products ${where}
     ORDER BY ${sortOrders[sort as ProductSortOption]}
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit]
  );
  const count = await db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM products ${where}`, values);
  return { items: items.rows, total: Number(count.rows[0].total), page, limit };
}

export async function findProduct(db: DbExecutor, key: string, includeInactive = false): Promise<StoreProduct | undefined> {
  const active = includeInactive ? "" : " AND is_active = TRUE";
  const byId = await db.query<StoreProduct>(`SELECT ${selectProduct} FROM products WHERE id = $1${active}`, [key]);
  if (byId.rows[0]) return byId.rows[0];
  const bySlug = await db.query<StoreProduct>(`SELECT ${selectProduct} FROM products WHERE slug = $1${active}`, [key]);
  const canonicalId = getCanonicalProductId(key);
  if (bySlug.rows[0] || key === canonicalId) return bySlug.rows[0];
  const canonical = await db.query<StoreProduct>(`SELECT ${selectProduct} FROM products WHERE id = $1${active}`, [canonicalId]);
  return canonical.rows[0];
}

export async function readProduct(key: string, includeInactive = false) {
  const product = await findProduct(await getStoreDatabase(), key, includeInactive);
  if (!product) throw notFound("Không tìm thấy sản phẩm.");
  return product;
}

export async function createProduct(body: Record<string, unknown>): Promise<StoreProduct> {
  const values = productValues(body, true);
  values.id = body.id === undefined ? crypto.randomUUID() : textValue(body.id, "id");
  const columns = Object.keys(values);
  const db = await getStoreDatabase();
  const result = await db.query<StoreProduct>(
    `INSERT INTO products (${columns.join(", ")})
     VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})
     RETURNING ${selectProduct}`,
    Object.values(values)
  );
  return result.rows[0];
}

export async function updateProduct(key: string, body: Record<string, unknown>): Promise<StoreProduct> {
  const values = productValues(body, false);
  const columns = Object.keys(values);
  if (columns.length === 0) throw invalidInput("Chưa có trường sản phẩm cần cập nhật.");
  const db = await getStoreDatabase();
  const product = await findProduct(db, key, true);
  if (!product) throw notFound("Không tìm thấy sản phẩm.");
  const assignments = columns.map((column, index) => `${column} = $${index + 1}`);
  const result = await db.query<StoreProduct>(
    `UPDATE products SET ${assignments.join(", ")}, updated_at = NOW()
     WHERE id = $${columns.length + 1} RETURNING ${selectProduct}`,
    [...Object.values(values), product.id]
  );
  if (!result.rows[0]) throw notFound("Không tìm thấy sản phẩm.");
  return result.rows[0];
}

export async function deleteProduct(key: string): Promise<void> {
  const db = await getStoreDatabase();
  const product = await findProduct(db, key, true);
  if (!product) throw notFound("Không tìm thấy sản phẩm.");
  const result = await db.query("DELETE FROM products WHERE id = $1", [product.id]);
  if (!result.rowCount) throw notFound("Không tìm thấy sản phẩm.");
}
