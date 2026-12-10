"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Search,
  Phone,
  Home,
  Truck,
  Mail,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { TopHeader } from "@/components/bachhoa/TopHeader";
import { Header } from "@/components/bachhoa/Header";
import { Navbar } from "@/components/bachhoa/Navbar";
import { Footer } from "@/components/bachhoa/Footer";
import { FloatingWidgets } from "@/components/bachhoa/FloatingWidgets";
import { useOrders } from "@/context/OrderContext";
import { GROCERY_DELIVERY_METHODS, isGroceryDeliveryMethod } from "@/lib/constants/grocery-delivery";

const PAYMENT_LABELS = {
  cod: "Tiền mặt khi nhận hàng (COD)",
  vietqr: "Chuyển khoản VietQR",
  vnpay: "VNPay Sandbox",
  momo: "Ví điện tử MoMo Sandbox",
};

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("code") || "TAPHOA-1082";
  const emailSent = searchParams.get("emailSent") !== "0";
  const { getOrderById } = useOrders();
  const order = getOrderById(orderCode);
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const expectedPoints = order ? Math.floor((order.total || 0) / 1000) : 0;

  return (
    <main className="max-w-[820px] mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xl p-6 sm:p-10 text-center">
        {/* Checkmark */}
        <div className="w-20 h-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-5 border-4 border-green-100 shadow-sm animate-bounce">
          <CheckCircle2 className="w-12 h-12" />
        </div>

        <span className="px-3 py-1 bg-green-50 text-green-700 text-xs font-bold rounded-full border border-green-200 uppercase tracking-wider inline-block mb-3">
          Đặt hàng thành công
        </span>

        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">
          Cảm Ơn Quý Khách Đã Mua Sắm!
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 max-w-lg mx-auto mb-6 leading-relaxed">
          Đơn hàng đã được lưu vào hệ thống. Cửa Hàng Bách Hóa Online đang chuẩn bị hàng cho bạn.
        </p>

        {/* Order Details Card */}
        <div className="bg-blue-50/50 rounded-2xl border border-blue-100 p-5 text-left mb-5 space-y-2.5 text-xs sm:text-sm">
          <div className="flex items-center justify-between pb-3 border-b border-blue-100">
            <span className="text-gray-500 font-medium">Mã đơn hàng:</span>
            <strong className="text-[#1b7dae] font-mono text-base font-black">
              #{orderCode}
            </strong>
          </div>

          {order && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Người nhận hàng:</span>
                <strong className="text-gray-800">
                  {order.recipientInfo?.recipientName} ({order.recipientInfo?.recipientPhone})
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Địa chỉ giao:</span>
                <span className="text-gray-800 font-medium text-right max-w-xs truncate">
                  {order.recipientInfo?.recipientAddress}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Thời gian hẹn giao:</span>
                <strong className="text-gray-800">
                  {[order.recipientInfo?.deliveryTimeSlot, order.recipientInfo?.deliveryDate].filter(Boolean).join(" – ")}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Phương thức thanh toán:</span>
                <span className="font-bold text-gray-800">
                  {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Trạng thái thanh toán:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${order.paymentStatus === "paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                    }`}
                >
                  {order.paymentStatus === "paid" ? "Đã thanh toán" : "Chờ thanh toán khi nhận"}
                </span>
              </div>
              {order.paymentTransactionId && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Mã giao dịch cổng TT:</span>
                  <span className="font-mono font-bold text-[#1b7dae]">
                    {order.paymentTransactionId}
                  </span>
                </div>
              )}
              {order.discount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-semibold">
                  <span>Giảm giá Voucher ({order.voucherCode}):</span>
                  <span>-{formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-blue-100 pt-2">
                <span className="text-gray-500">Tổng thanh toán:</span>
                <strong className="text-[#df4c00] text-base font-black">
                  {formatPrice(order.total)}
                </strong>
              </div>
            </>
          )}
        </div>

        {/* CRM Points + Email Notification Info */}
        {order && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 text-left text-xs">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Tích điểm CRM thành viên</div>
                <div className="text-[11px] mt-0.5">
                  Bạn sẽ nhận được <strong>+{expectedPoints} điểm</strong> khi đơn hàng chuyển sang trạng thái Hoàn thành.
                </div>
              </div>
            </div>

            {emailSent && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="font-bold">Email xác nhận đã được gửi</div>
                  <div className="text-[11px] mt-0.5 truncate">
                    Tới: <strong>{order.recipientInfo?.senderEmail || "khachhang@bachhoanhungoc.com"}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#1b7dae] hover:underline cursor-pointer"
                  >
                    {showEmailPreview ? "Ẩn nội dung email" : "Xem nội dung email"}
                    {showEmailPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Simulated Email Notification Preview */}
        {showEmailPreview && order && (
          <div className="mb-6 text-left bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs space-y-2">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2 text-[11px] text-gray-500">
              <span><strong>Từ:</strong> no-reply@bachhoaonline.vn</span>
              <span><strong>Tiêu đề:</strong> Xác nhận đơn hàng #{orderCode}</span>
            </div>
            <p className="text-gray-700 leading-relaxed">
              Xin chào <strong>{order.recipientInfo?.recipientName}</strong>, Cửa Hàng Bách Hóa Online đã nhận được đơn hàng <strong>#{orderCode}</strong> ({order.items?.length || 0} sản phẩm) với tổng giá trị <strong>{formatPrice(order.total)}</strong>.
            </p>
            {order.paymentResponseMessage && (
              <p className="text-emerald-700 text-[11px] font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> {order.paymentResponseMessage}
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`/order-tracking?code=${orderCode}`}
            className="px-6 py-3.5 bg-[#1b7dae] hover:bg-[#15638c] text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            THEO DÕI TIẾN ĐỘ ĐƠN HÀNG NGAY
          </Link>
          <Link
            href="/"
            className="px-6 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5"
          >
            <Home className="w-4 h-4" /> Về trang chủ
          </Link>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-center gap-6 text-xs text-gray-500">
          <span className="flex items-center gap-1 text-gray-600">
            <Phone className="w-3.5 h-3.5 text-[#1b7dae]" /> Hotline hỗ trợ: <strong>0908.123.456</strong>
          </span>
          {isGroceryDeliveryMethod(order?.deliveryMethod) && (
            <span className="flex items-center gap-1 text-gray-600">
              <Truck className="w-3.5 h-3.5 text-[#1b7dae]" /> {GROCERY_DELIVERY_METHODS[order.deliveryMethod].label}
            </span>
          )}
        </div>
      </div>
    </main>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] font-sans antialiased pb-14 lg:pb-0 flex flex-col justify-between">
      <div>
        <TopHeader />
        <Header />
        <Navbar />
        <Suspense fallback={<div className="text-center py-20 text-gray-500 text-sm">Đang tải thông tin đơn hàng...</div>}>
          <SuccessContent />
        </Suspense>
      </div>
      <Footer />
      <FloatingWidgets />
    </div>
  );
}
