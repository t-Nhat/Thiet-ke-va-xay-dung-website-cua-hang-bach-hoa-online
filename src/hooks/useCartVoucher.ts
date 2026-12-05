"use client";

import { useEffect, useState } from "react";
import { getCartItemUnitPrice, type CartItem } from "@/types/cart";
import { calculateShippingFee } from "@/lib/constants/order";
import type { VoucherValidationResult } from "@/types/voucher";

export function useCartVoucher(cart: CartItem[], subtotal: number, code: string | null) {
  const body = code && cart.length ? JSON.stringify({
    code,
    items: cart.map((item) => ({
      productId: item.product.id,
      quantity: item.quantity,
      unit: item.selectedUnit,
      unitPrice: getCartItemUnitPrice(item),
      category: item.product.category,
    })),
  }) : null;
  const [response, setResponse] = useState<{
    body: string;
    error?: string;
    voucher?: VoucherValidationResult;
  }>();

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    async function validate() {
      try {
        const result = await fetch("/api/vouchers/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
        const data = await result.json();
        if (!result.ok) throw new Error(data?.error?.message || "Không thể kiểm tra mã giảm giá.");
        if (!controller.signal.aborted) setResponse({ body: body!, voucher: data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResponse({
            body: body!,
            error: error instanceof Error ? error.message : "Không thể kiểm tra mã giảm giá.",
          });
        }
      }
    }
    void validate();
    return () => controller.abort();
  }, [body]);

  const current = response?.body === body ? response : undefined;
  const validVoucher = current?.voucher?.valid ? current.voucher : undefined;
  const shipping = calculateShippingFee(subtotal);
  const shippingDiscount = Math.min(shipping, validVoucher?.shippingDiscount ?? 0);
  const discount = Math.min(subtotal, Math.max(0, (validVoucher?.discountAmount ?? 0) - shippingDiscount));
  const shippingFee = shipping - shippingDiscount;
  return {
    voucher: current?.voucher,
    error: current?.error,
    loading: Boolean(body && !current),
    discount,
    shippingFee,
    total: subtotal - discount + shippingFee,
  };
}
