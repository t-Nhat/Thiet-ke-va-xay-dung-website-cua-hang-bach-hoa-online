export const GROCERY_FREE_SHIPPING_THRESHOLD = 200_000;

export const GROCERY_DELIVERY_METHODS = {
  standard: { label: "Giao tiêu chuẩn", fee: 20_000 },
  scheduled: { label: "Giao theo khung giờ", fee: 25_000 },
  express: { label: "Giao siêu tốc trong 2H", fee: 35_000 },
} as const;

export type GroceryDeliveryMethod = keyof typeof GROCERY_DELIVERY_METHODS;

export function isGroceryDeliveryMethod(value: unknown): value is GroceryDeliveryMethod {
  return typeof value === "string" && Object.hasOwn(GROCERY_DELIVERY_METHODS, value);
}

export function groceryDeliveryFee(
  method: GroceryDeliveryMethod,
  subtotal: number,
  freeShippingVoucher = false,
) {
  if (subtotal <= 0) return 0;
  const baseWaiver = subtotal >= GROCERY_FREE_SHIPPING_THRESHOLD || freeShippingVoucher;
  return GROCERY_DELIVERY_METHODS[method].fee - (baseWaiver ? GROCERY_DELIVERY_METHODS.standard.fee : 0);
}
