"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { OrderReceipt } from "./OrderReceipt";
import type { Order } from "@/types/order";



export default function CheckoutSuccessPage() {
  return (
    <main className="mx-auto w-full max-w-xl p-4 sm:p-8">
      <Suspense fallback={<p role="status">Đang tải đơn hàng…</p>}>
        <OrderReceiptRoute />
      </Suspense>
    </main>
  );
}

function OrderReceiptRoute() {
  const orderId = useSearchParams().get("order");
  if (!orderId) {
    return <><p role="alert">Thiếu mã đơn hàng.</p><Link href="/cart">Về giỏ hàng</Link></>;
  }
  return <OrderReceiptLoader key={orderId} orderId={orderId} />;
}

function OrderReceiptLoader({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          cache: "no-store", signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body?.error?.message || "Không thể tải đơn hàng.");
        if (!controller.signal.aborted) setOrder(body);
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : "Không thể tải đơn hàng.");
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [orderId]);
  if (error) return <><p role="alert">{error}</p><Link href="/cart">Về giỏ hàng</Link></>;
  if (!order) return <p role="status">Đang tải đơn hàng…</p>;
  return <OrderReceipt order={order} />;
}
