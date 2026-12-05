"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  Clock,
  CreditCard,
  QrCode,
  Banknote,
  Copy,
  CheckCircle2,
  Sparkles,
  Mail,
  MapPin,
  AlertCircle,
  ShieldCheck,
  Truck,
  Tag,
  Lock,
  X,
} from "lucide-react";
import { TopHeader } from "@/components/bachhoanhungoc/TopHeader";
import { Header } from "@/components/bachhoanhungoc/Header";
import { Navbar } from "@/components/bachhoanhungoc/Navbar";
import { Footer } from "@/components/bachhoanhungoc/Footer";
import { FloatingWidgets } from "@/components/bachhoanhungoc/FloatingWidgets";
import { MobileNav } from "@/components/bachhoanhungoc/MobileNav";
import { PaymentQrImage } from "@/components/bachhoanhungoc/PaymentQrImage";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";
import { useVouchers } from "@/context/VoucherContext";

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart, totalPrice, clearCart } = useCart();
  const { currentUser } = useAuth();
  const { createOrder } = useOrders();
  const { vouchers, useVoucher, validateVoucher, checkVoucherApi } = useVouchers();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Recipient Info
  const [recipientName, setRecipientName] = useState("Nguyễn Văn Tuấn");
  const [recipientPhone, setRecipientPhone] = useState("0908123456");
  const [senderEmail, setSenderEmail] = useState("khachhang@bachhoanhungoc.com");
  const [recipientAddress, setRecipientAddress] = useState("125 Hùng Vương, Phường 2");
  const [recipientCity, setRecipientCity] = useState("TP. Mỹ Tho, Tiền Giang");
  const [sendEmailNotification, setSendEmailNotification] = useState(true);
  const [hasSyncedUser, setHasSyncedUser] = useState(false);

  // Delivery Time Slot
  const [deliveryDate, setDeliveryDate] = useState("Hôm nay");
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState("Giao siêu tốc trong 2H");
  const [orderNote, setOrderNote] = useState("Giao trước 5h chiều, đóng gói cẩn thận tránh vỡ mì.");

  // Payment Method
  const [paymentMethod, setPaymentMethod] = useState("vietqr");
  const [copiedField, setCopiedField] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Interactive Sandbox Gateway Modal state (FR07: VNPay / MoMo Sandbox)
  const [sandboxModal, setSandboxModal] = useState(null); // "vnpay" | "momo" | null
  const [sandboxCardNumber, setSandboxCardNumber] = useState("9704198526191432198");
  const [sandboxCardHolder, setSandboxCardHolder] = useState("NGUYEN VAN A");
  const [sandboxOtp, setSandboxOtp] = useState("123456");
  const [momoPhone, setMomoPhone] = useState("0908123456");
  const [momoOtp, setMomoOtp] = useState("000000");
  const [gatewayProcessing, setGatewayProcessing] = useState(false);
  const [gatewayError, setGatewayError] = useState("");

  // Voucher state
  const voucherFromCart = searchParams.get("voucher") || "";
  const discountFromCart = Number(searchParams.get("discount") || "0");
  const freeshipFromCart = searchParams.get("freeship") === "1";

  const [voucherInput, setVoucherInput] = useState(voucherFromCart);
  const [appliedVoucher, setAppliedVoucher] = useState(voucherFromCart);
  const [discountAmount, setDiscountAmount] = useState(discountFromCart);
  const [isFreeShipVoucher, setIsFreeShipVoucher] = useState(freeshipFromCart);
  const [voucherError, setVoucherError] = useState("");

  // Sync recipient fields once currentUser loads
  useEffect(() => {
    if (currentUser && !hasSyncedUser) {
      if (currentUser.name) setRecipientName(currentUser.name);
      if (currentUser.phone) setRecipientPhone(currentUser.phone);
      if (currentUser.email) setSenderEmail(currentUser.email);
      if (currentUser.address) setRecipientAddress(currentUser.address);
      setHasSyncedUser(true);
    }
  }, [currentUser, hasSyncedUser]);

  // Restore saved voucher if user navigated directly to /checkout
  useEffect(() => {
    if (!voucherFromCart) {
      try {
        const saved = localStorage.getItem("bachhoanhungoc_cart_voucher");
        if (saved) {
          setVoucherInput(saved);
          setAppliedVoucher(saved);
        }
      } catch (e) {}
    }
  }, [voucherFromCart]);

  // Re-validate voucher whenever appliedVoucher, vouchers catalog, or totalPrice changes
  useEffect(() => {
    if (appliedVoucher && totalPrice > 0) {
      const result = validateVoucher(appliedVoucher, totalPrice);
      if (result.valid) {
        setDiscountAmount(result.discount);
        setIsFreeShipVoucher(result.voucher?.type === "freeship");
        setVoucherError("");
      } else {
        setDiscountAmount(0);
        setIsFreeShipVoucher(false);
        setVoucherError(result.message);
      }
    }
  }, [appliedVoucher, totalPrice, vouchers]);

  const activeVouchers = useMemo(() => {
    const now = new Date();
    return vouchers.filter((v) => {
      if (!v.isActive || v.usedCount >= v.usageLimit) return false;
      const start = new Date(v.startDate);
      const end = new Date(v.endDate + "T23:59:59");
      return now >= start && now <= end;
    });
  }, [vouchers]);

  const handleApplyVoucher = async (codeToApply = voucherInput) => {
    setVoucherError("");
    const clean = codeToApply.trim().toUpperCase();
    if (!clean) return;
    const result = await checkVoucherApi(clean, totalPrice);
    if (result.valid) {
      setAppliedVoucher(clean);
      setVoucherInput(clean);
      setDiscountAmount(result.discount);
      setIsFreeShipVoucher(result.voucher?.type === "freeship");
      try {
        localStorage.setItem("bachhoanhungoc_cart_voucher", clean);
      } catch (e) {}
    } else {
      setVoucherError(result.message);
    }
  };

  const handleRemoveVoucher = () => {
    setVoucherInput("");
    setAppliedVoucher("");
    setDiscountAmount(0);
    setIsFreeShipVoucher(false);
    setVoucherError("");
    try {
      localStorage.removeItem("bachhoanhungoc_cart_voucher");
    } catch (e) {}
  };

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p) + "₫";

  const isFreeShip = totalPrice >= 200000 || isFreeShipVoucher;
  const shippingFee = isFreeShip ? 0 : 20000;
  const finalTotal = Math.max(0, totalPrice - discountAmount + shippingFee);

  // VietQR Bank Info
  const bankAccount = {
    bankName: "MB Bank (Ngân Hàng Quân Đội)",
    accountNumber: "0908123456",
    accountHolder: "BACH HOA NHU NGOC",
    memoPrefix: "TAPHOA",
  };

  const phoneSuffix = recipientPhone.replace(/\D/g, "").slice(-4) || "8888";
  const transferMemo = `${bankAccount.memoPrefix} ${phoneSuffix}`;
  const codMemo = `COD ${phoneSuffix}`;
  const vnpayMemo = `VNPAY ${phoneSuffix}`;
  const momoMemo = `MOMO ${phoneSuffix}`;

  const vietQrUrl = `https://api.vietqr.io/image/970422-0908123456-compact2.png?amount=${finalTotal}&addInfo=${encodeURIComponent(
    transferMemo
  )}&accountName=BACH%20HOA%20NHU%20NGOC`;

  const codQrPayload = `COD-SHIPPER|BACHHOANHUNGOC|AMOUNT=${finalTotal}|PHONE=${recipientPhone}|MEMO=${codMemo}`;
  const codQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&color=059669&data=${encodeURIComponent(
    codQrPayload
  )}`;

  const vnpayQrPayload = `VNPAYQR|MERCHANT:BACHHOANHUNGOC|TERMINAL:NHUNGOC01|AMOUNT:${finalTotal}|CCY:VND|INFO:${vnpayMemo}`;
  const vnpayQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&color=005BAA&data=${encodeURIComponent(
    vnpayQrPayload
  )}`;

  const momoQrPayload = `2|99|0908123456|BACH HOA NHU NGOC||0|0|${finalTotal}|${momoMemo}|transfer_myqr`;
  const momoQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&color=A50064&data=${encodeURIComponent(
    momoQrPayload
  )}`;

  const copyToClipboard = (text, fieldKey) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField((cur) => (cur === fieldKey ? "" : cur)), 2000);
  };

  const finalizeOrder = async ({ paymentStatus, paymentTransactionId, paymentPaidAt, paymentResponseMessage, paidAmount }) => {
    setIsSubmitting(true);
    const orderItems = cart.map((item) => ({
      product: item.product,
      quantity: item.quantity,
    }));

    try {
      const effectiveVoucher = voucherError ? "" : appliedVoucher;
      const effectiveDiscount = voucherError ? 0 : discountAmount;

      const newOrder = await createOrder({
        items: orderItems,
        recipientInfo: {
          senderName: recipientName.trim(),
          senderPhone: recipientPhone.trim(),
          senderEmail: senderEmail.trim() || currentUser?.email || "khachhang@bachhoanhungoc.com",
          recipientName: recipientName.trim(),
          recipientPhone: recipientPhone.trim(),
          recipientAddress: recipientAddress.trim(),
          recipientCity: recipientCity.trim(),
          deliveryDate,
          deliveryTimeSlot,
          note: orderNote.trim(),
        },
        paymentMethod,
        paymentStatus,
        paymentTransactionId,
        paymentPaidAt,
        paymentResponseMessage,
        paidAmount,
        subtotal: totalPrice,
        discount: effectiveDiscount,
        voucherCode: effectiveVoucher,
        shippingFee,
        total: finalTotal,
      });

      if (effectiveVoucher) {
        useVoucher(effectiveVoucher);
      }

      clearCart();

      setTimeout(() => {
        setIsSubmitting(false);
        const emailParam = sendEmailNotification ? "&emailSent=1" : "";
        router.push(`/checkout/success?code=${newOrder?.code || "TAPHOA-SUCCESS"}${emailParam}`);
      }, 350);
    } catch (err) {
      setIsSubmitting(false);
      setFormError("Có lỗi xảy ra khi tạo đơn hàng: " + err.message);
    }
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (cart.length === 0) {
      setFormError("Giỏ hàng của bạn đang trống. Vui lòng chọn sản phẩm trước khi đặt hàng!");
      return;
    }

    if (!recipientName.trim() || !recipientPhone.trim() || !recipientAddress.trim()) {
      setFormError("Vui lòng điền đầy đủ tên người nhận, số điện thoại và địa chỉ giao hàng!");
      return;
    }

    // Open interactive Sandbox Gateway for VNPay / MoMo
    if (paymentMethod === "vnpay" || paymentMethod === "momo") {
      setGatewayError("");
      setSandboxModal(paymentMethod);
      return;
    }

    // Direct submission for COD or VietQR
    const nowIso = new Date().toISOString();
    if (paymentMethod === "vietqr") {
      await finalizeOrder({
        paymentStatus: "paid",
        paymentTransactionId: `VIETQR-${Date.now().toString().slice(-8)}`,
        paymentPaidAt: nowIso,
        paymentResponseMessage: `Đã xác nhận chuyển khoản VietQR (${transferMemo})`,
        paidAmount: finalTotal,
      });
    } else {
      await finalizeOrder({
        paymentStatus: "pending",
        paymentTransactionId: "",
        paymentPaidAt: null,
        paymentResponseMessage: "Chờ thanh toán tiền mặt khi nhận hàng (COD)",
        paidAmount: 0,
      });
    }
  };

  const handleConfirmSandboxPayment = async (e) => {
    e.preventDefault();
    setGatewayError("");

    if (sandboxModal === "vnpay") {
      if (!sandboxCardNumber.trim() || !sandboxOtp.trim()) {
        setGatewayError("Vui lòng nhập đầy đủ số thẻ test và mã OTP VNPay Sandbox.");
        return;
      }
      if (sandboxOtp.trim() !== "123456") {
        setGatewayError("Mã OTP Sandbox không hợp lệ (OTP thử nghiệm là 123456).");
        return;
      }
    } else if (sandboxModal === "momo") {
      if (!momoPhone.trim() || momoOtp.trim() !== "000000") {
        setGatewayError("Mã OTP MoMo Sandbox không hợp lệ (OTP thử nghiệm là 000000).");
        return;
      }
    }

    setGatewayProcessing(true);
    await new Promise((r) => setTimeout(r, 1400));

    const prefix = sandboxModal === "vnpay" ? "VNPAY" : "MOMO";
    const txId = `${prefix}-${Date.now().toString().slice(-8)}`;
    const msg =
      sandboxModal === "vnpay"
        ? `00 - Thanh toán VNPay Sandbox thành công (Thẻ NCB *${sandboxCardNumber.slice(-4)})`
        : `0 - Thanh toán Ví MoMo Sandbox thành công (SĐT ${momoPhone})`;

    setGatewayProcessing(false);
    setSandboxModal(null);

    await finalizeOrder({
      paymentStatus: "paid",
      paymentTransactionId: txId,
      paymentPaidAt: new Date().toISOString(),
      paymentResponseMessage: msg,
      paidAmount: finalTotal,
    });
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] font-sans antialiased pb-14 lg:pb-0 flex flex-col justify-between">
      <div>
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        {/* Breadcrumb */}
        <div className="bg-white py-3 border-b border-gray-100 shadow-2xs">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
            <Link href="/" className="hover:text-[#1b7dae]">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/cart" className="hover:text-[#1b7dae]">
              Giỏ hàng
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#1b7dae] font-semibold">Đặt hàng & Thanh toán</span>
          </div>
        </div>

        <main className="max-w-[1200px] mx-auto px-4 py-8">
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Thông Tin Giao Hàng & Thanh Toán
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Bách Hóa Như Ngọc cam kết đóng thùng carton cẩn thận và giao tận tay trong 2H
            </p>
          </div>

          {formError && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleOrderSubmit}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Delivery & Payment Details */}
              <div className="lg:col-span-7 space-y-6">
                {/* 1. Recipient Information */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                    <h2 className="font-extrabold text-base text-gray-900 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-[#1b7dae]" />
                      1. Địa Chỉ Nhận Hàng Tạp Hóa
                    </h2>
                    {currentUser?.addresses && currentUser.addresses.length > 0 && (
                      <select
                        onChange={(e) => {
                          const found = currentUser.addresses.find((a) => a.id === e.target.value);
                          if (found) {
                            setRecipientName(found.recipientName || recipientName);
                            setRecipientPhone(found.phone || recipientPhone);
                            setRecipientAddress(found.address || recipientAddress);
                          }
                        }}
                        className="text-[11px] px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 text-[#1b7dae] font-bold cursor-pointer"
                        defaultValue=""
                      >
                        <option value="" disabled>
                          Chọn từ sổ địa chỉ ({currentUser.addresses.length})
                        </option>
                        {currentUser.addresses.map((addr) => (
                          <option key={addr.id} value={addr.id}>
                            {addr.label}: {addr.address}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Họ & Tên người nhận *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ví dụ: Nguyễn Văn Tuấn"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Số điện thoại nhận hàng *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="Ví dụ: 0908123456"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>
                  </div>

                  <div className="text-xs space-y-4">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#1b7dae]" />
                        Email nhận thông báo đơn hàng
                      </label>
                      <input
                        type="email"
                        placeholder="example@gmail.com"
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                      <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sendEmailNotification}
                          onChange={(e) => setSendEmailNotification(e.target.checked)}
                          className="accent-[#1b7dae]"
                        />
                        Gửi email xác nhận chi tiết ngay khi đặt hàng thành công
                      </label>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Địa chỉ chi tiết (Số nhà, tên đường, khu dân cư) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ví dụ: Số 125 Đường Hùng Vương, Phường 2"
                        value={recipientAddress}
                        onChange={(e) => setRecipientAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Tỉnh / Thành Phố
                      </label>
                      <input
                        type="text"
                        value={recipientCity}
                        onChange={(e) => setRecipientCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Delivery Time Slot & Notes */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
                  <h2 className="font-extrabold text-base text-gray-900 flex items-center gap-2 pb-2 border-b border-gray-100">
                    <Clock className="w-5 h-5 text-[#1b7dae]" />
                    2. Thời Gian Giao & Ghi Chú Đơn Hàng
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Ngày nhận hàng
                      </label>
                      <select
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:border-[#1b7dae] font-semibold"
                      >
                        <option value="Hôm nay">Hôm nay (Giao ngay)</option>
                        <option value="Ngày mai">Ngày mai</option>
                        <option value="Ngày kia">Ngày kia</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Khung giờ giao hàng
                      </label>
                      <select
                        value={deliveryTimeSlot}
                        onChange={(e) => setDeliveryTimeSlot(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:border-[#1b7dae] font-semibold"
                      >
                        <option value="Giao siêu tốc trong 2H">Giao siêu tốc trong 2H</option>
                        <option value="Sáng (08:00 - 11:30)">Sáng (08:00 - 11:30)</option>
                        <option value="Chiều (13:30 - 17:00)">Chiều (13:30 - 17:00)</option>
                        <option value="Tối (17:30 - 20:30)">Tối (17:30 - 20:30)</option>
                      </select>
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-bold text-gray-700 mb-1">
                      Ghi chú thêm cho nhân viên giao hàng
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ví dụ: Gọi trước khi giao 10 phút, gửi bác bảo vệ nếu vắng nhà..."
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      className="w-full p-3 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                    />
                  </div>
                </div>

                {/* 3. Payment Method */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
                  <h2 className="font-extrabold text-base text-gray-900 flex items-center gap-2 pb-2 border-b border-gray-100">
                    <CreditCard className="w-5 h-5 text-[#1b7dae]" />
                    3. Phương Thức Thanh Toán
                  </h2>

                  <div className="space-y-3">
                    {/* COD Option */}
                    <label
                      className={`flex items-start gap-3 p-4 rounded-2xl border transition-all cursor-pointer ${
                        paymentMethod === "cod"
                          ? "border-emerald-600 bg-emerald-50/40"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cod"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                        className="mt-1 accent-emerald-600"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5 text-sm">
                          <Banknote className="w-4 h-4 text-emerald-600" />
                          Thanh toán khi nhận hàng (COD)
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                            QR Shipper
                          </span>
                        </div>
                        <p className="text-gray-500 mt-1 leading-relaxed">
                          Nhận hàng tạp hóa tận nơi, đồng kiểm tra hàng trước khi thanh toán tiền mặt hoặc quét mã QR COD cho shipper. Trạng thái lưu: <strong>Chờ thanh toán</strong>.
                        </p>

                        {paymentMethod === "cod" && (
                          <div className="mt-4 p-4 rounded-2xl bg-white border border-emerald-200 space-y-3">
                            <div className="flex flex-col sm:flex-row items-center gap-4">
                              <div className="flex flex-col items-center gap-1 shrink-0">
                                <div className="w-36 h-36 bg-white p-2 rounded-xl border-2 border-emerald-200 shadow-xs flex items-center justify-center">
                                  <PaymentQrImage
                                    src={codQrUrl}
                                    alt="QR COD Shipper Bách Hóa Như Ngọc"
                                    data={codQrPayload}
                                    accentColor="#059669"
                                    badgeText="COD QR"
                                  />
                                </div>
                                <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider">
                                  MÃ QR COD ĐỒNG KIỂM
                                </span>
                              </div>

                              <div className="space-y-1.5 text-xs text-gray-700 flex-1">
                                <div>
                                  Hình thức: <strong className="text-emerald-700">Thu tiền mặt hoặc quét QR lúc nhận</strong>
                                </div>
                                <div>
                                  Đơn vị giao: <strong>Bách Hóa Như Ngọc Express</strong>
                                </div>
                                <div>
                                  Số tiền thu hộ: <strong className="text-base text-[#df4c00]">{formatPrice(finalTotal)}</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Mã phiếu COD: </span>
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono font-bold text-emerald-800">
                                    {codMemo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(codMemo, "cod-memo")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "cod-memo" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">Đã copy!</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </label>

                    {/* VietQR Option */}
                    <label
                      className={`flex items-start gap-3 p-4 rounded-2xl border transition-all cursor-pointer ${
                        paymentMethod === "vietqr"
                          ? "border-[#1b7dae] bg-blue-50/50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="vietqr"
                        checked={paymentMethod === "vietqr"}
                        onChange={() => setPaymentMethod("vietqr")}
                        className="mt-1 accent-[#1b7dae]"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5 text-sm">
                          <QrCode className="w-4 h-4 text-[#1b7dae]" />
                          Chuyển khoản QR Napas 24/7 (VietQR)
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1b7dae] text-white">
                            Khuyên dùng
                          </span>
                        </div>
                        <p className="text-gray-500 mt-1 leading-relaxed">
                          Mở App ngân hàng bất kỳ để quét mã VietQR có sẵn số tiền và nội dung chuyển khoản tự động chính xác 100%.
                        </p>

                        {paymentMethod === "vietqr" && (
                          <div className="mt-4 p-4 rounded-2xl bg-white border border-blue-200 space-y-3">
                            <div className="flex flex-col sm:flex-row items-center gap-4">
                              <div className="flex flex-col items-center gap-1 shrink-0">
                                <div className="w-36 h-36 bg-white p-2 rounded-xl border-2 border-blue-200 shadow-xs flex items-center justify-center">
                                  <PaymentQrImage
                                    src={vietQrUrl}
                                    alt="VietQR Bách Hóa Như Ngọc"
                                    data={`VIETQR|MB|${bankAccount.accountNumber}|${finalTotal}|${transferMemo}`}
                                    accentColor="#1b7dae"
                                    badgeText="VietQR"
                                  />
                                </div>
                                <span className="text-[10px] font-black text-[#1b7dae] uppercase tracking-wider">
                                  MÃ VIETQR NAPAS 24/7
                                </span>
                              </div>

                              <div className="space-y-1.5 text-xs text-gray-700 flex-1">
                                <div>
                                  Ngân hàng: <strong>{bankAccount.bankName}</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Số tài khoản: </span>
                                  <strong className="text-base text-[#1b7dae] font-mono font-black">
                                    {bankAccount.accountNumber}
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(bankAccount.accountNumber, "vietqr-stk")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                    title="Copy STK"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "vietqr-stk" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">
                                      Đã sao chép!
                                    </span>
                                  )}
                                </div>
                                <div>
                                  Chủ tài khoản: <strong>{bankAccount.accountHolder}</strong>
                                </div>
                                <div>
                                  Số tiền: <strong className="text-base text-[#df4c00]">{formatPrice(finalTotal)}</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Nội dung: </span>
                                  <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 font-mono font-bold text-gray-800">
                                    {transferMemo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(transferMemo, "vietqr-memo")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "vietqr-memo" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">
                                      Đã copy!
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </label>

                    {/* VNPay Sandbox Option */}
                    <label
                      className={`flex items-start gap-3 p-4 rounded-2xl border transition-all cursor-pointer ${
                        paymentMethod === "vnpay"
                          ? "border-blue-700 bg-indigo-50/40"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="vnpay"
                        checked={paymentMethod === "vnpay"}
                        onChange={() => setPaymentMethod("vnpay")}
                        className="mt-1 accent-blue-700"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5 text-sm">
                          <CreditCard className="w-4 h-4 text-blue-700" />
                          <span className="text-blue-700">Cổng thanh toán VNPay</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                            Sandbox QR
                          </span>
                        </div>
                        <p className="text-gray-500 mt-1 leading-relaxed">
                          Quét mã VNPAY-QR hoặc thanh toán thẻ ATM nội địa NCB / Visa qua cổng VNPay Sandbox. Tự động cập nhật trạng thái &quot;Đã thanh toán&quot;.
                        </p>

                        {paymentMethod === "vnpay" && (
                          <div className="mt-4 space-y-3">
                            <div className="p-4 rounded-2xl bg-white border border-blue-200 flex flex-col sm:flex-row items-center gap-4">
                              <div className="flex flex-col items-center gap-1 shrink-0">
                                <div className="w-36 h-36 bg-white p-2 rounded-xl border-2 border-blue-700/30 shadow-xs flex items-center justify-center">
                                  <PaymentQrImage
                                    src={vnpayQrUrl}
                                    alt="VNPay QR Bách Hóa Như Ngọc"
                                    data={vnpayQrPayload}
                                    accentColor="#005BAA"
                                    badgeText="VNPAY QR"
                                  />
                                </div>
                                <span className="text-[10px] font-black text-blue-700 uppercase tracking-wider">
                                  MÃ VNPAY-QR SANDBOX
                                </span>
                              </div>

                              <div className="space-y-1.5 text-xs text-gray-700 flex-1">
                                <div>
                                  Cổng thanh toán: <strong className="text-blue-700">VNPAY-QR / ATM Nội địa</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Mã điểm bán: </span>
                                  <strong className="text-sm text-blue-700 font-mono font-black">
                                    NHUNGOC01
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard("NHUNGOC01", "vnpay-merchant")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                    title="Copy mã điểm bán"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "vnpay-merchant" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">Đã copy!</span>
                                  )}
                                </div>
                                <div>
                                  Đơn vị thụ hưởng: <strong>BACH HOA NHU NGOC</strong>
                                </div>
                                <div>
                                  Số tiền: <strong className="text-base text-[#df4c00]">{formatPrice(finalTotal)}</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Nội dung: </span>
                                  <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 font-mono font-bold text-blue-900">
                                    {vnpayMemo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(vnpayMemo, "vnpay-memo")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "vnpay-memo" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">Đã copy!</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] space-y-1">
                              <div className="font-bold flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" /> Thẻ Test VNPay Sandbox (dùng ở bước xác nhận)
                              </div>
                              <div>Ngân hàng: <strong>NCB</strong> • Số thẻ: <strong className="font-mono">9704198526191432198</strong></div>
                              <div>Chủ thẻ: <strong>NGUYEN VAN A</strong> • Phát hành: <strong>07/15</strong> • OTP: <strong>123456</strong></div>
                            </div>
                          </div>
                        )}
                      </div>
                    </label>

                    {/* MoMo Option */}
                    <label
                      className={`flex items-start gap-3 p-4 rounded-2xl border transition-all cursor-pointer ${
                        paymentMethod === "momo"
                          ? "border-pink-600 bg-pink-50/40"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="momo"
                        checked={paymentMethod === "momo"}
                        onChange={() => setPaymentMethod("momo")}
                        className="mt-1 accent-pink-600"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5 text-sm">
                          <span className="text-pink-600 font-bold">Ví điện tử MoMo</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-100 text-pink-700">
                            Sandbox QR
                          </span>
                        </div>
                        <p className="text-gray-500 mt-1">
                          Quét mã QR Ví MoMo hoặc xác thực OTP Sandbox để thanh toán trực tuyến và tự động xác nhận đơn hàng.
                        </p>

                        {paymentMethod === "momo" && (
                          <div className="mt-4 space-y-3">
                            <div className="p-4 rounded-2xl bg-white border border-pink-200 flex flex-col sm:flex-row items-center gap-4">
                              <div className="flex flex-col items-center gap-1 shrink-0">
                                <div className="w-36 h-36 bg-white p-2 rounded-xl border-2 border-pink-500/30 shadow-xs flex items-center justify-center">
                                  <PaymentQrImage
                                    src={momoQrUrl}
                                    alt="MoMo QR Bách Hóa Như Ngọc"
                                    data={momoQrPayload}
                                    accentColor="#A50064"
                                    badgeText="MoMo QR"
                                  />
                                </div>
                                <span className="text-[10px] font-black text-pink-700 uppercase tracking-wider">
                                  MÃ QR VÍ MOMO
                                </span>
                              </div>

                              <div className="space-y-1.5 text-xs text-gray-700 flex-1">
                                <div>
                                  Ví điện tử: <strong className="text-pink-700">MoMo E-Wallet</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Số điện thoại ví: </span>
                                  <strong className="text-base text-pink-700 font-mono font-black">
                                    0908123456
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard("0908123456", "momo-phone")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                    title="Copy SĐT MoMo"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "momo-phone" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">Đã sao chép!</span>
                                  )}
                                </div>
                                <div>
                                  Chủ ví: <strong>BACH HOA NHU NGOC</strong>
                                </div>
                                <div>
                                  Số tiền: <strong className="text-base text-[#df4c00]">{formatPrice(finalTotal)}</strong>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span>Lời nhắn: </span>
                                  <span className="px-2 py-0.5 rounded-md bg-pink-50 border border-pink-200 font-mono font-bold text-pink-900">
                                    {momoMemo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(momoMemo, "momo-memo")}
                                    className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {copiedField === "momo-memo" && (
                                    <span className="text-[10px] text-emerald-600 font-bold">Đã copy!</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 text-pink-800 text-[11px] space-y-1">
                              <div className="font-bold flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" /> Thông tin Test MoMo Sandbox
                              </div>
                              <div>Số điện thoại ví: <strong className="font-mono">0908123456</strong> • Mã OTP: <strong>000000</strong></div>
                            </div>
                          </div>
                        )}
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right Column: Order Items Summary */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
                  <h3 className="font-bold text-base text-gray-900 pb-2 border-b border-gray-100 flex items-center justify-between">
                    <span>Đơn Hàng ({cart.length} món)</span>
                    <Link href="/cart" className="text-xs font-semibold text-[#1b7dae] hover:underline">
                      Chỉnh sửa
                    </Link>
                  </h3>

                  {/* Cart Items Preview */}
                  <div className="max-h-56 overflow-y-auto space-y-3 pr-1 divide-y divide-gray-100 text-xs">
                    {cart.map((item) => (
                      <div key={item.product.id} className="pt-2 flex items-center gap-3">
                        <img
                          src={item.product.image}
                          alt={item.product.name}
                          className="w-12 h-12 object-contain rounded-lg border border-gray-200 shrink-0 p-0.5 bg-gray-50"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-800 line-clamp-1">
                            {item.product.name}
                          </h4>
                          <div className="text-[11px] text-gray-400">
                            {item.product.unit ? `ĐVT: ${item.product.unit}` : ""} • SL: x{item.quantity}
                          </div>
                        </div>
                        <div className="font-bold text-gray-900 text-right">
                          {formatPrice(item.product.price * item.quantity)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Direct Voucher Entry on Checkout */}
                  <div className="border-t border-gray-100 pt-3 space-y-2 text-xs">
                    <div className="font-bold text-gray-700 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[#1b7dae]" />
                      Mã giảm giá (Voucher)
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Nhập mã voucher..."
                        value={voucherInput}
                        onChange={(e) => setVoucherInput(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-xl uppercase font-bold focus:outline-hidden focus:border-[#1b7dae]"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyVoucher()}
                        className="px-3.5 py-2 bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white border border-blue-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                      >
                        Áp dụng
                      </button>
                    </div>
                    {activeVouchers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeVouchers.slice(0, 4).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => handleApplyVoucher(v.code)}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-bold border cursor-pointer transition-colors ${
                              appliedVoucher === v.code
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-blue-50 text-[#1b7dae] border-blue-200 hover:bg-[#1b7dae] hover:text-white"
                            }`}
                          >
                            {v.code}
                          </button>
                        ))}
                      </div>
                    )}
                    {appliedVoucher && !voucherError && (
                      <div className="flex items-center justify-between text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 font-semibold">
                        <span>Đang áp dụng: {appliedVoucher}</span>
                        <button
                          type="button"
                          onClick={handleRemoveVoucher}
                          className="text-red-600 underline cursor-pointer"
                        >
                          Bỏ mã
                        </button>
                      </div>
                    )}
                    {voucherError && (
                      <div className="text-[11px] text-red-600 font-medium">{voucherError}</div>
                    )}
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="border-t border-gray-100 pt-3 space-y-2 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>Tạm tính tiền hàng:</span>
                      <span className="font-bold text-gray-800">{formatPrice(totalPrice)}</span>
                    </div>

                    {discountAmount > 0 && !voucherError && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span className="flex items-center gap-1">
                          <Tag className="w-3 h-3" />
                          Voucher ({appliedVoucher}):
                        </span>
                        <span>-{formatPrice(discountAmount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>Phí giao hàng:</span>
                      <span>
                        {isFreeShip ? (
                          <span className="text-emerald-600 font-bold">Miễn phí giao hàng</span>
                        ) : (
                          <span className="font-semibold text-gray-800">{formatPrice(shippingFee)}</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Final Total */}
                  <div className="border-t border-gray-100 pt-3 flex items-baseline justify-between">
                    <span className="font-bold text-sm text-gray-900">Tổng thanh toán:</span>
                    <span className="text-xl sm:text-2xl font-black text-[#df4c00]">
                      {formatPrice(finalTotal)}
                    </span>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting || gatewayProcessing}
                    className="w-full py-4 px-4 bg-[#1b7dae] hover:bg-[#15638c] text-white font-black text-sm rounded-2xl shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span>Đang tiếp nhận đơn hàng...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        {paymentMethod === "vnpay"
                          ? "THANH TOÁN QUA VNPAY SANDBOX"
                          : paymentMethod === "momo"
                          ? "THANH TOÁN QUA VÍ MOMO SANDBOX"
                          : "XÁC NHẬN ĐẶT HÀNG TẠP HÓA"}
                      </>
                    )}
                  </button>

                  <div className="text-[11px] text-gray-400 text-center leading-relaxed">
                    Bằng việc nhấn đặt hàng, hệ thống sẽ tạo mã đơn, tự động trừ tồn kho và gửi thông báo xác nhận.
                  </div>
                </div>

                {/* Assurance Card */}
                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-2 text-xs text-gray-600">
                  <div className="font-bold text-[#1b7dae] flex items-center gap-1.5">
                    <Truck className="w-4 h-4" /> Cam kết giao hàng đúng hẹn
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Đơn hàng sẽ được nhân viên kho soạn đúng hàng, kiểm tra hạn sử dụng và đóng gói chống sốc trước khi bàn giao cho shipper.
                  </p>
                </div>

                {/* CRM Points Info */}
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1 text-xs text-amber-800">
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" /> Tích điểm thành viên CRM
                  </div>
                  <p className="text-[11px]">
                    Đơn hàng này sẽ tích lũy <strong>+{Math.floor(finalTotal / 1000)} điểm</strong> khi giao hàng hoàn thành (1 điểm / 1.000₫).
                    {currentUser && (
                      <span className="block mt-0.5">
                        Hiện tại: <strong>{currentUser.points || 0} điểm</strong> ({currentUser.memberLevel || "Thành viên"}).
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </form>
        </main>

        {/* Interactive VNPay / MoMo Sandbox Payment Gateway Modal (FR07) */}
        {sandboxModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div
                className={`p-5 text-white flex items-center justify-between ${
                  sandboxModal === "vnpay"
                    ? "bg-gradient-to-r from-blue-800 to-[#1b7dae]"
                    : "bg-gradient-to-r from-pink-700 to-pink-500"
                }`}
              >
                <div>
                  <div className="text-[11px] uppercase tracking-wider opacity-85 font-bold">
                    Cổng Thanh Toán Trực Tuyến (Sandbox)
                  </div>
                  <h3 className="text-lg font-black flex items-center gap-2 mt-0.5">
                    <Lock className="w-4 h-4" />
                    {sandboxModal === "vnpay" ? "VNPAY SANDBOX GATEWAY" : "VÍ MOMO SANDBOX"}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={gatewayProcessing}
                  onClick={() => setSandboxModal(null)}
                  className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmSandboxPayment} className="p-6 space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                  <div>
                    <div className="text-gray-500">Đơn vị thụ hưởng</div>
                    <div className="font-bold text-gray-900">Bách Hóa Tổng Hợp Như Ngọc</div>
                  </div>
                  <div className="text-right">
                    <div className="text-gray-500">Số tiền thanh toán</div>
                    <div className="text-lg font-black text-[#df4c00]">{formatPrice(finalTotal)}</div>
                  </div>
                </div>

                {gatewayError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{gatewayError}</span>
                  </div>
                )}

                {sandboxModal === "vnpay" ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4 p-3 rounded-2xl bg-blue-50 border border-blue-200">
                      <div className="w-20 h-20 rounded-xl border border-blue-200 bg-white p-1 shrink-0 flex items-center justify-center">
                        <PaymentQrImage
                          src={vnpayQrUrl}
                          alt="VNPay Sandbox QR"
                          data={vnpayQrPayload}
                          accentColor="#005BAA"
                          badgeText="VNPAY"
                        />
                      </div>
                      <div className="text-[11px] text-blue-900 space-y-1">
                        <div className="font-bold">Quét VNPAY-QR hoặc nhập thẻ ATM test bên dưới</div>
                        <div>Mã điểm bán: <strong className="font-mono">NHUNGOC01</strong></div>
                        <div>OTP mặc định: <strong className="font-mono">123456</strong></div>
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Ngân hàng phát hành thẻ</label>
                      <input
                        type="text"
                        readOnly
                        value="NCB - Ngân hàng TMCP Quốc Dân (Test)"
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Số thẻ ATM Sandbox</label>
                      <input
                        type="text"
                        value={sandboxCardNumber}
                        onChange={(e) => setSandboxCardNumber(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-hidden focus:border-blue-600"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Tên chủ thẻ</label>
                        <input
                          type="text"
                          value={sandboxCardHolder}
                          onChange={(e) => setSandboxCardHolder(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 font-bold uppercase"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Mã OTP (123456)</label>
                        <input
                          type="text"
                          value={sandboxOtp}
                          onChange={(e) => setSandboxOtp(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold focus:outline-hidden focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4 p-3 rounded-2xl bg-pink-50 border border-pink-200">
                      <div className="w-20 h-20 rounded-xl border border-pink-200 bg-white p-1 shrink-0 flex items-center justify-center">
                        <PaymentQrImage
                          src={momoQrUrl}
                          alt="MoMo Sandbox QR"
                          data={momoQrPayload}
                          accentColor="#A50064"
                          badgeText="MoMo"
                        />
                      </div>
                      <div className="text-[11px] text-pink-900 space-y-1">
                        <div className="font-bold">Quét mã QR hoặc nhập OTP ví MoMo test</div>
                        <div>Tài khoản ví: <strong className="font-mono">{momoPhone}</strong></div>
                        <div>OTP mặc định: <strong className="font-mono">000000</strong></div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Số điện thoại MoMo</label>
                        <input
                          type="text"
                          value={momoPhone}
                          onChange={(e) => setMomoPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Mã OTP (000000)</label>
                        <input
                          type="text"
                          value={momoOtp}
                          onChange={(e) => setMomoOtp(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono font-bold"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={gatewayProcessing}
                    onClick={() => setGatewayError("Mô phỏng giao dịch thất bại (Mã lỗi 24: Khách hàng hủy / Không đủ số dư). Bạn có thể thử lại!")}
                    className="px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
                  >
                    Test Lỗi
                  </button>
                  <button
                    type="submit"
                    disabled={gatewayProcessing}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-white font-black shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                      sandboxModal === "vnpay"
                        ? "bg-blue-700 hover:bg-blue-800"
                        : "bg-pink-600 hover:bg-pink-700"
                    }`}
                  >
                    {gatewayProcessing ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        Đang xác thực Sandbox...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Xác Nhận Thanh Toán
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <Footer />
        <FloatingWidgets />
        <MobileNav isMobileMenuOpen={mobileMenuOpen} setIsMobileMenuOpen={setMobileMenuOpen} />
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-gray-500 text-sm">Đang tải trang thanh toán...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
