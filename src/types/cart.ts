import type { Product, ProductUnitKey, ProductVariant } from "./product";

export interface CartItem {
  product: Product;
  quantity: number;
  selectedUnit?: ProductUnitKey;
  unitLabel?: string;
  unitPrice?: number;
  lineKey?: string;
}

export type LegacyProductShape = Partial<Product> &
  Pick<Product, "id" | "name" | "price" | "image">;

export interface LegacyCartItem {
  product: LegacyProductShape;
  quantity: number;
  selectedUnit?: ProductUnitKey;
  unitLabel?: string;
  unitPrice?: number;
  lineKey?: string;
}

export type CartStorageItem = CartItem | LegacyCartItem;

export interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, unit?: ProductUnitKey) => boolean;
  removeFromCart: (idOrLineKey: string) => void;
  updateQuantity: (idOrLineKey: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  isHydrated: boolean;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  wishlistCount: number;
  toggleWishlist: (productId: string) => void;
  wishlist: string[];
  appliedVoucherCode: string | null;
  setAppliedVoucherCode: (code: string | null) => void;
}

export function resolveCartUnit(
  product: Pick<Product, "defaultUnit" | "unit" | "variants">,
  selectedUnit?: ProductUnitKey
): ProductUnitKey {
  if (typeof selectedUnit === "string" && selectedUnit.trim()) {
    return selectedUnit.trim();
  }
  if (product.defaultUnit && String(product.defaultUnit).trim().length > 0) {
    return product.defaultUnit;
  }
  if (product.variants && product.variants.length > 0) {
    return product.variants[0].unit;
  }
  if (product.unit && product.unit.trim().length > 0) {
    return product.unit;
  }
  return "default";
}

export function getCartItemLineKey(
  productOrItem: Pick<Product, "id" | "defaultUnit" | "unit" | "variants"> | CartItem,
  selectedUnit?: ProductUnitKey
): string {
  if ("product" in productOrItem) {
    const unit = resolveCartUnit(productOrItem.product, productOrItem.selectedUnit);
    return `${productOrItem.product.id}::${unit}`;
  }
  const unit = resolveCartUnit(productOrItem, selectedUnit);
  return `${productOrItem.id}::${unit}`;
}

export function findProductVariant(
  product: Pick<Product, "variants">,
  unit?: ProductUnitKey
): ProductVariant | undefined {
  if (!product.variants || product.variants.length === 0 || !unit) {
    return undefined;
  }
  return product.variants.find((v) => v.unit === unit);
}

export function getCartItemUnitPrice(item: CartItem): number {
  if (typeof item.unitPrice === "number" && Number.isFinite(item.unitPrice) && item.unitPrice >= 0) {
    return item.unitPrice;
  }
  const variant = findProductVariant(item.product, item.selectedUnit);
  return variant?.price ?? item.product.price;
}

export function getCartItemMaxQuantity(item: CartItem): number {
  const variant = findProductVariant(item.product, item.selectedUnit);
  return variant?.stock ?? item.product.stock ?? item.product.totalStock ?? 999;
}

export function normalizeCartItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<LegacyCartItem>;
  if (!candidate.product || typeof candidate.product !== "object") return null;

  const p = candidate.product;
  if (
    typeof p.id !== "string" ||
    !p.id.trim() ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    typeof p.price !== "number" ||
    !Number.isFinite(p.price) ||
    p.price < 0 ||
    typeof p.image !== "string"
  ) {
    return null;
  }

  const quantity = candidate.quantity === undefined ? 1 : candidate.quantity;
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return null;

  const product: Product = { ...p };
  const selectedUnit = resolveCartUnit(product, candidate.selectedUnit);
  const variant = findProductVariant(product, selectedUnit);
  const unitPrice =
    typeof candidate.unitPrice === "number" && Number.isFinite(candidate.unitPrice) && candidate.unitPrice >= 0
      ? candidate.unitPrice
      : variant?.price ?? product.price;
  const unitLabel =
    candidate.unitLabel ??
    variant?.label ??
    (selectedUnit !== "default" ? selectedUnit : product.unit);
  const lineKey = getCartItemLineKey(product, selectedUnit);

  return {
    product,
    quantity,
    selectedUnit,
    unitLabel,
    unitPrice,
    lineKey,
  };
}

export function normalizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const merged = new Map<string, CartItem>();
  for (const entry of raw) {
    const item = normalizeCartItem(entry);
    if (!item) continue;
    const key = getCartItemLineKey(item);
    const existing = merged.get(key);
    if (existing) {
      const quantity = existing.quantity + item.quantity;
      if (Number.isSafeInteger(quantity)) merged.set(key, { ...existing, quantity });
    } else {
      merged.set(key, { ...item, lineKey: key });
    }
  }
  return Array.from(merged.values());
}
