import { expect, it } from "vitest";
import {
  groceryDeliveryFee,
  isGroceryDeliveryMethod,
  type GroceryDeliveryMethod,
} from "@/lib/constants/grocery-delivery";

const fees: [GroceryDeliveryMethod, number, number][] = [
  ["standard", 20_000, 0],
  ["scheduled", 25_000, 5_000],
  ["express", 35_000, 15_000],
];

it.each(fees)("quotes %s and applies at most the standard fee waiver", (method, regular, discounted) => {
  expect(groceryDeliveryFee(method, 199_999)).toBe(regular);
  expect(groceryDeliveryFee(method, 200_000)).toBe(discounted);
  expect(groceryDeliveryFee(method, 100_000, true)).toBe(discounted);
  expect(groceryDeliveryFee(method, 200_000, true)).toBe(discounted);
  expect(groceryDeliveryFee(method, 0)).toBe(0);
});

it("accepts only configured delivery methods", () => {
  expect(isGroceryDeliveryMethod("express")).toBe(true);
  expect(isGroceryDeliveryMethod("toString")).toBe(false);
  expect(isGroceryDeliveryMethod("unknown")).toBe(false);
});
