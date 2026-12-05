export type ProductUnitKey = "goi" | "thung" | (string & {});

export interface ProductVariant {
  unit: ProductUnitKey;
  label: string;
  price: number;
  originalPrice?: number;
  stock?: number;
  multiplier?: number;
}

export type ProductUnitVariant = ProductVariant;

export interface Product {
  id: string;
  slug?: string;
  name: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  soldCount?: number;
  totalStock?: number;
  stock?: number;
  image: string;
  category?: string;
  brand?: string;
  sku?: string;
  description?: string;
  unit?: string;
  defaultUnit?: ProductUnitKey;
  variants?: ProductVariant[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Canonical persisted/API product shape where slug and stock are guaranteed. */
export interface StoreProduct extends Product {
  slug: string;
  stock: number;
}

export interface CreateProductInput {
  id?: string;
  slug?: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  soldCount?: number;
  totalStock?: number;
  stock?: number;
  image: string;
  category?: string;
  brand?: string;
  sku?: string;
  description?: string;
  unit?: string;
  defaultUnit?: ProductUnitKey;
  variants?: ProductVariant[];
  isActive?: boolean;
}

export interface UpdateProductInput {
  slug?: string;
  name?: string;
  price?: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  soldCount?: number;
  totalStock?: number;
  stock?: number;
  image?: string;
  category?: string | null;
  brand?: string | null;
  sku?: string | null;
  description?: string | null;
  unit?: string | null;
  defaultUnit?: ProductUnitKey | null;
  variants?: ProductVariant[];
  isActive?: boolean;
}

export type ProductSortOption =
  | "default"
  | "price-asc"
  | "price-desc"
  | "name-asc"
  | "name-desc"
  | "newest";

export interface ProductListQuery {
  search?: string;
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  includeInactive?: boolean;
  sort?: ProductSortOption;
  page?: number;
  limit?: number;
}

export interface ProductListResponse {
  items: StoreProduct[];
  total: number;
  page: number;
  limit: number;
}

export function getProductSlug(product: Pick<Product, "id" | "slug">): string {
  return product.slug && product.slug.trim().length > 0 ? product.slug : product.id;
}

export function getCanonicalProductId(id: string): string {
  return id === "n-1" ? "sp-hao-hao" : id;
}

export function getProductStock(product: Pick<Product, "stock" | "totalStock">): number {
  return product.stock ?? product.totalStock ?? 0;
}
