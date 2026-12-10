"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Search, Star } from "lucide-react";
import { TopHeader } from "@/components/bachhoa/TopHeader";
import { Header } from "@/components/bachhoa/Header";
import { Navbar } from "@/components/bachhoa/Navbar";
import { Footer } from "@/components/bachhoa/Footer";
import { FloatingWidgets } from "@/components/bachhoa/FloatingWidgets";
import { MobileNav } from "@/components/bachhoa/MobileNav";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";
import { formatDateTime, formatVnd } from "@/lib/utils";
import { GROCERY_DELIVERY_METHODS, isGroceryDeliveryMethod } from "@/lib/constants/grocery-delivery";

const ORDER_STATUS = {
  pending: "Tiếp nhận đơn",
  preparing: "Kho đang soạn hàng",
  photo_sent: "Đã xuất kho",
  delivering: "Đang giao hàng",
  completed: "Giao thành công",
  cancelled: "Đã hủy đơn",
};

const PAYMENT_STATUS = {
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
  pending: "Chờ thanh toán",
};

const PAYMENT_METHOD = {
  cod: "Tiền mặt COD",
  vietqr: "VietQR chuyển khoản",
  vnpay: "VNPay Sandbox",
  momo: "MoMo Sandbox",
};

const DELIVERY_STAGES = ["pending", "preparing", "photo_sent", "delivering", "completed"];
const TABLE_HEADERS = ["#", "Mã giao dịch", "Sản phẩm", "Số lượng", "Thanh toán", "Thời gian"];

function TrackingForm({ initialCode }) {
  const { isAdmin } = useAuth();
  const { cancelOrder, updateOrderStatus } = useOrders();
  const [code, setCode] = useState(initialCode);
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  async function lookup(searchCode) {
    const params = new URLSearchParams({ client: "1", code: searchCode });
    const response = await fetch(`/api/orders?${params}`, { cache: "no-store" });

    if (response.status === 401) {
      setOrder(null);
      setLoginRequired(true);
      return;
    }
    if (!response.ok) throw new Error("Order lookup failed");

    const { data } = await response.json();
    const matched = Array.isArray(data) && data.find(
      (item) => item.code?.toUpperCase() === searchCode
    );
    setOrder(matched || null);
    if (!matched) setError("Không tìm thấy đơn hàng theo mã này.");
  }

  function clearResult() {
    setOrder(null);
    setError("");
    setLoginRequired(false);
    setConfirmCancel(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const searchCode = code.trim().replace(/^#/, "").trim().toUpperCase();
    clearResult();

    if (!searchCode) {
      setError("Vui lòng nhập mã đơn hàng.");
      return;
    }

    setBusy(true);
    try {
      await lookup(searchCode);
    } catch {
      setError("Không thể tra cứu đơn hàng lúc này. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const nextStatus = order && DELIVERY_STAGES[DELIVERY_STAGES.indexOf(order.orderStatus) + 1];

  async function changeOrderStatus(cancelling) {
    setBusy(true);
    setError("");
    setConfirmCancel(false);
    try {
      if (cancelling) {
        if (!(await cancelOrder(order.id))) throw new Error("Order cancellation failed");
      } else {
        await updateOrderStatus(order.id, nextStatus);
      }
      await lookup(order.code.toUpperCase());
    } catch {
      setError("Không thể cập nhật đơn hàng lúc này. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8">
      <section className="mx-auto max-w-xl rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="mb-5 text-xl font-black text-gray-900 sm:text-2xl">Tra cứu đơn hàng</h1>

        <form onSubmit={handleSubmit} className="space-y-2">
          <label htmlFor="tracking-code" className="block text-sm font-bold text-gray-700">
            Mã đơn hàng
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="tracking-code"
              type="text"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                clearResult();
              }}
              required
              disabled={busy}
              autoComplete="off"
              placeholder="Ví dụ: TAPHOA-1082"
              className="min-w-0 flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 focus:border-[#1b7dae] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b7dae] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#15638c] disabled:opacity-60"
            >
              <Search className="size-4" aria-hidden="true" />
              {busy && !order ? "Đang tra cứu..." : "Tra cứu"}
            </button>
          </div>
        </form>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
        {loginRequired && (
          <p role="status" className="mt-3 text-sm text-gray-700">
            Vui lòng <Link href="/account/login" className="font-bold text-[#1b7dae] underline">đăng nhập</Link> để xem đơn hàng.
          </p>
        )}
      </section>

      {order && (
        <section aria-labelledby="tracking-result" className="mt-6 overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-5 sm:px-6">
            <div className="space-y-1">
              <h2 id="tracking-result" className="text-lg font-black text-gray-900">Đơn hàng #{order.code}</h2>
              <p className="text-sm text-gray-600">
                {ORDER_STATUS[order.orderStatus] || order.orderStatus}
                {" · "}{PAYMENT_STATUS[order.paymentStatus] || "Chờ thanh toán"}
                {order.paymentMethod && ` · ${PAYMENT_METHOD[order.paymentMethod] || order.paymentMethod}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm font-semibold">
              {order.orderStatus === "pending" && !confirmCancel && (
                <button type="button" onClick={() => setConfirmCancel(true)} disabled={busy} className="rounded-lg bg-red-50 px-3 py-2 text-red-700 hover:bg-red-100">
                  Hủy đơn hàng
                </button>
              )}
              {isAdmin && order.orderStatus !== "cancelled" && nextStatus && (
                <button type="button" onClick={() => changeOrderStatus(false)} disabled={busy} className="rounded-lg bg-blue-50 px-3 py-2 text-[#1b7dae] hover:bg-blue-100">
                  Chuyển bước kế tiếp
                </button>
              )}
            </div>
          </div>
          {confirmCancel && (
            <div className="flex flex-wrap items-center gap-3 border-t border-red-100 bg-red-50 px-5 py-3 text-sm text-red-800">
              <p>Bạn muốn hủy đơn hàng này?</p>
              <button type="button" onClick={() => setConfirmCancel(false)} className="font-bold">Giữ lại đơn</button>
              <button type="button" onClick={() => changeOrderStatus(true)} className="rounded-lg bg-red-700 px-3 py-2 font-bold text-white">Xác nhận hủy đơn</button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table aria-labelledby="tracking-result" className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-y border-gray-100 bg-blue-50/60 text-gray-700">
                <tr>
                  {TABLE_HEADERS.map((heading) => (
                    <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 first:pl-5">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {order.items?.map((item, index) => {
                  const product = item.product;
                  const slug = product?.slug || item.productSlug || product?.id || item.productId;
                  const productName = product?.name || item.productName || "Sản phẩm";
                  const productPath = slug && `/products/${encodeURIComponent(slug)}`;
                  const amount = item.lineTotal ?? (item.unitPrice ?? product?.price ?? 0) * item.quantity;

                  return (
                    <tr key={item.id ?? index}>
                      <td className="py-4 pl-5 pr-4 text-gray-500">{index + 1}</td>
                      <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-gray-700">{order.paymentTransactionId || "—"}</td>
                      <td className="px-4 py-4 font-semibold text-gray-900">
                        {productPath ? <Link href={productPath} className="hover:text-[#1b7dae]">{productName}</Link> : productName}
                        {order.orderStatus !== "cancelled" && productPath && (
                          <Link
                            href={`${productPath}?reviewOrder=${encodeURIComponent(order.code)}#reviews-section`}
                            className="mt-1 flex w-fit items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                          >
                            <Star className="size-3" aria-hidden="true" /> Đánh giá
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-700">{item.quantity}</td>
                      <td className="whitespace-nowrap px-4 py-4 font-bold text-[#df4c00]">{formatVnd(amount)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-gray-600">{order.createdAt ? formatDateTime(order.createdAt) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap justify-between gap-3 border-t border-gray-100 px-5 py-4 text-sm sm:px-6">
            {isGroceryDeliveryMethod(order.deliveryMethod) && (
              <span className="text-gray-600">
                {GROCERY_DELIVERY_METHODS[order.deliveryMethod].label} · Phí giao: {order.shippingFee ? formatVnd(order.shippingFee) : "Miễn phí"}
              </span>
            )}
            <div className="ml-auto flex gap-3 font-bold">
              <span>Tổng thanh toán</span>
              <span className="text-[#df4c00]">{formatVnd(order.total)}</span>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function OrderTrackingContent() {
  const initialCode = useSearchParams().get("code") || "";
  return <TrackingForm key={initialCode} initialCode={initialCode} />;
}

export default function OrderTrackingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-14 font-sans text-[#1e293b] antialiased lg:pb-0">
      <TopHeader />
      <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
      <Navbar />

      <div className="border-b border-gray-100 bg-white py-3 shadow-2xs">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 text-xs text-gray-500 sm:text-sm">
          <Link href="/" className="hover:text-[#1b7dae]">Trang chủ</Link>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-[#1b7dae]">Tra cứu đơn hàng</span>
        </div>
      </div>

      <Suspense fallback={<div className="py-16 text-center text-sm text-gray-500">Đang tải trang tra cứu...</div>}>
        <OrderTrackingContent />
      </Suspense>

      <Footer />
      <FloatingWidgets />
      <MobileNav isMobileMenuOpen={mobileMenuOpen} setIsMobileMenuOpen={setMobileMenuOpen} />
    </div>
  );
}
