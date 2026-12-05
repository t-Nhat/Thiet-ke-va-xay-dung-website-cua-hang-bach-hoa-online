import Link from "next/link";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants/order";
import type { Order } from "@/types/order";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

export function OrderReceipt({ order }: { order: Order }) {
  const bank = order.bankTransferInfo;
  const needsTransfer = order.paymentMethod === "BANK_TRANSFER" && order.paymentStatus === "AWAITING_PAYMENT" &&
    order.orderStatus !== "CANCELLED";
  return (
    <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 sm:p-8">
      <h1 className="text-2xl font-bold">Đã tiếp nhận đơn hàng</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt>Mã đơn</dt><dd className="font-semibold">{order.orderCode}</dd>
        <dt>Phương thức</dt><dd>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
        <dt>Đơn hàng</dt><dd>{ORDER_STATUS_LABELS[order.orderStatus]}</dd>
        <dt>Thanh toán</dt><dd>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</dd>
        <dt>Tổng tiền</dt><dd className="font-semibold">{money.format(order.totalAmount)}</dd>
      </dl>
      {order.paymentMethod === "COD" && order.paymentStatus === "UNPAID" && order.orderStatus !== "CANCELLED" && (
        <p>Thanh toán {money.format(order.totalAmount)} khi nhận hàng.</p>
      )}
      {needsTransfer && bank && (
        <section className="space-y-2 rounded-xl bg-blue-50 p-4" aria-label="Hướng dẫn chuyển khoản">
          <h2 className="font-semibold">Hướng dẫn chuyển khoản</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt>Ngân hàng</dt><dd>{bank.bankName}</dd>
            <dt>Số tài khoản</dt><dd className="font-mono">{bank.accountNumber}</dd>
            <dt>Chủ tài khoản</dt><dd>{bank.accountHolder}</dd>
            <dt>Số tiền</dt><dd className="font-semibold">{money.format(bank.amount)}</dd>
            <dt>Nội dung</dt><dd className="font-mono break-all">{bank.transferContent}</dd>
          </dl>
          <p className="text-sm">Đơn sẽ được xác nhận sau khi cửa hàng nhận được tiền.</p>
        </section>
      )}
      <Link href="/collections/all" className="inline-block text-[#1b7dae] underline">Tiếp tục mua hàng</Link>
    </div>
  );
}
