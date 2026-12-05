"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CartProvider, useCart } from "@/context/CartContext";
import { useCartVoucher } from "@/hooks/useCartVoucher";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@/lib/constants/order";
import { getCartItemLineKey, getCartItemUnitPrice } from "@/types/cart";
import { shippingError, shippingFields } from "@/types/checkout";
import type { CreateOrderRequest, Order, PaymentMethod, ShippingDetails } from "@/types/order";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const fieldClass = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2";

export default function CheckoutPage() {
  return <CartProvider><CheckoutForm /></CartProvider>;
}

function CheckoutForm() {
  const router = useRouter();
  const { cart, totalPrice, appliedVoucherCode, clearCart, isHydrated } = useCart();
  const quote = useCartVoucher(cart, totalPrice, appliedVoucherCode);
  const [shipping, setShipping] = useState<ShippingDetails>({ recipientName: "", phone: "", address: "", note: "" });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ body: string; key: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !cart.length || quote.loading) return;
    const validation = shippingError(shipping);
    if (validation || (appliedVoucherCode && !quote.voucher?.valid)) {
      setError(validation ?? "Vui lòng kiểm tra lại mã giảm giá trong giỏ hàng.");
      return;
    }
    const request: CreateOrderRequest = {
      items: cart.map((item) => ({ productId: item.product.id, unit: item.selectedUnit, quantity: item.quantity })),
      shipping,
      paymentMethod,
      voucherCode: appliedVoucherCode,
    };
    const body = JSON.stringify(request);
    if (attempt.current?.body !== body) attempt.current = { body, key: crypto.randomUUID() };
    inFlight.current = true;
    setSubmitting(true);
    setError("");
    try {
      const session = await fetch("/api/orders/session", { method: "POST" });
      if (!session.ok) throw new Error("Không thể bắt đầu phiên đặt hàng.");
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "Không thể tạo đơn hàng.");
      const order = data as Order;
      if (!order.id) throw new Error("Máy chủ chưa trả về mã đơn hàng.");
      clearCart();
      router.replace(`/checkout/success?order=${encodeURIComponent(order.id)}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Không thể tạo đơn hàng.");
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (!isHydrated) return <main className="mx-auto max-w-4xl p-6"><p role="status">Đang tải giỏ hàng…</p></main>;

  return (
    <main className="mx-auto w-full max-w-4xl p-4 sm:p-8">
      <Link href="/cart" className="text-sm text-[#1b7dae] underline">Quay lại giỏ hàng</Link>
      <h1 className="my-4 text-2xl font-bold">Đặt hàng</h1>
      {!cart.length && !submitting ? <p>Giỏ hàng đang trống.</p> : (
        <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
          <fieldset disabled={submitting} className="space-y-3 rounded-xl border border-gray-200 p-4">
            <legend className="px-1 font-semibold">Thông tin giao hàng</legend>
            {shippingFields.map(([name, label, maxLength, autoComplete]) => (
              <label key={name} className="block text-sm">
                {label}
                <input required name={name} autoComplete={autoComplete} maxLength={maxLength}
                  type={name === "phone" ? "tel" : "text"} className={fieldClass} value={shipping[name]}
                  onChange={(event) => setShipping({ ...shipping, [name]: event.target.value })}
                />
              </label>
            ))}
            <label className="block text-sm">
              Ghi chú giao hàng
              <textarea className={fieldClass} name="note" maxLength={500} value={shipping.note}
                onChange={(event) => setShipping({ ...shipping, note: event.target.value })}
              />
            </label>
          </fieldset>
          <div className="space-y-4">
            <fieldset disabled={submitting} className="space-y-2 rounded-xl border border-gray-200 p-4">
              <legend className="px-1 font-semibold">Phương thức thanh toán</legend>
              {PAYMENT_METHODS.map((method) => (
                <label key={method} className="flex gap-2">
                  <input type="radio" name="paymentMethod" checked={paymentMethod === method} value={method}
                    onChange={() => setPaymentMethod(method)} />
                  {PAYMENT_METHOD_LABELS[method]}
                </label>
              ))}
            </fieldset>
            <section className="space-y-3 rounded-xl border border-gray-200 p-4" aria-label="Tóm tắt đơn hàng">
              <ul className="space-y-2 text-sm">
                {cart.map((item) => (
                  <li key={getCartItemLineKey(item)} className="flex justify-between gap-3">
                    <span>{item.product.name}{item.unitLabel ? ` (${item.unitLabel})` : ""} × {item.quantity}</span>
                    <span>{money.format(getCartItemUnitPrice(item) * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1 border-t pt-2 text-sm">
                <div className="flex justify-between"><dt>Tạm tính</dt><dd>{money.format(totalPrice)}</dd></div>
                <div className="flex justify-between"><dt>Giảm giá</dt><dd>{money.format(quote.discount)}</dd></div>
                <div className="flex justify-between"><dt>Phí giao hàng</dt><dd>{money.format(quote.shippingFee)}</dd></div>
                <div className="flex justify-between font-bold"><dt>Tổng thanh toán dự kiến</dt><dd>{money.format(quote.total)}</dd></div>
              </dl>
              {appliedVoucherCode && <p role="status">{quote.loading ? "Đang kiểm tra mã…" : quote.error ?? quote.voucher?.message}</p>}
            </section>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <button type="submit" disabled={submitting || quote.loading || !cart.length} className="w-full rounded-xl bg-[#1b7dae] px-4 py-3 font-semibold text-white disabled:opacity-50">
              {submitting ? "Đang tạo đơn…" : "Xác nhận đặt hàng"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
