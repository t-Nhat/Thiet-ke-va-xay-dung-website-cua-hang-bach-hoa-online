"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowLeft,
  Tag,
  Truck,
  ArrowRight,
  CheckCircle2,
  Ticket,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useVouchers } from "@/context/VoucherContext";
import { TopHeader } from "@/components/bachhoa/TopHeader";
import { Header } from "@/components/bachhoa/Header";
import { Navbar } from "@/components/bachhoa/Navbar";
import { Footer } from "@/components/bachhoa/Footer";
import { FloatingWidgets } from "@/components/bachhoa/FloatingWidgets";
import { CartQuantityInput } from "@/components/bachhoa/CartQuantityInput";
import { getCartItemMaxQuantity } from "@/types/cart";
import { GROCERY_FREE_SHIPPING_THRESHOLD, groceryDeliveryFee } from "@/lib/constants/grocery-delivery";
import { MobileNav } from "@/components/bachhoa/MobileNav";

export default function CartPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    cart,
    removeFromCart,
    updateQuantity,
    clearCart,
    totalPrice,
    totalItems,
    appliedVoucherCode,
    setAppliedVoucherCode,
  } = useCart();
  const { vouchers, validateVoucher, checkVoucherApi } = useVouchers();

  const [voucherCode, setVoucherCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [voucherApplied, setVoucherApplied] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [isFreeship, setIsFreeship] = useState(false);

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p) + "₫";

  // Restore saved voucher session (FR05 session persistence)
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (appliedVoucherCode) {
        setVoucherCode(appliedVoucherCode);
        setVoucherApplied(appliedVoucherCode);
        return;
      }
      try {
        const savedVoucher = localStorage.getItem("bachhoanhungoc_cart_voucher");
        if (savedVoucher) {
          setVoucherCode(savedVoucher);
          setVoucherApplied(savedVoucher);
          setAppliedVoucherCode?.(savedVoucher);
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, [appliedVoucherCode]);

  // Dynamically re-validate voucher whenever cart total or voucher catalog updates
  useEffect(() => {
    if (!voucherApplied) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (totalPrice <= 0) {
        setDiscountAmount(0);
        setIsFreeship(false);
        return;
      }
      const result = validateVoucher(voucherApplied, totalPrice);
      if (result.valid) {
        setDiscountAmount(result.discount);
        setIsFreeship(result.voucher?.type === "freeship");
        setVoucherError("");
      } else {
        setDiscountAmount(0);
        setIsFreeship(false);
        setVoucherError(result.message);
      }
    });
    return () => {
      active = false;
    };
  }, [totalPrice, voucherApplied, vouchers]);

  // Dynamic list of currently active & valid vouchers from VoucherContext
  const availableVouchers = useMemo(() => {
    const now = new Date();
    return vouchers.filter((v) => {
      if (!v.isActive || v.usedCount >= v.usageLimit) return false;
      const startStr = String(v.startDate || "2026-01-01").slice(0, 10);
      const endStr = String(v.endDate || "2026-12-31").slice(0, 10);
      const start = new Date(`${startStr}T00:00:00`);
      const end = new Date(`${endStr}T23:59:59`);
      return now >= start && now <= end;
    });
  }, [vouchers]);

  // Freeship threshold 200,000₫ for grocery
  const freeShipThreshold = GROCERY_FREE_SHIPPING_THRESHOLD;
  const qualifiesFreeShip = totalPrice >= freeShipThreshold || isFreeship;
  const shippingFee = groceryDeliveryFee("standard", totalPrice, isFreeship);
  const progressPercent = Math.min(100, Math.round((totalPrice / freeShipThreshold) * 100));

  const applyCode = async (rawCode) => {
    setVoucherError("");
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    const result = await checkVoucherApi(code, totalPrice);
    if (result.valid) {
      setDiscountAmount(result.discount);
      setVoucherApplied(code);
      setVoucherCode(code);
      setIsFreeship(result.voucher?.type === "freeship");
      setAppliedVoucherCode?.(code);
      try {
        localStorage.setItem("bachhoanhungoc_cart_voucher", code);
      } catch (e) { }
    } else {
      setVoucherError(result.message);
      setDiscountAmount(0);
      setVoucherApplied("");
      setIsFreeship(false);
      setAppliedVoucherCode?.(null);
      try {
        localStorage.removeItem("bachhoanhungoc_cart_voucher");
      } catch (e) { }
    }
  };

  const handleApplyVoucher = (e) => {
    e.preventDefault();
    applyCode(voucherCode);
  };

  const handleRemoveVoucher = () => {
    setVoucherCode("");
    setDiscountAmount(0);
    setVoucherApplied("");
    setVoucherError("");
    setIsFreeship(false);
    setAppliedVoucherCode?.(null);
    try {
      localStorage.removeItem("bachhoanhungoc_cart_voucher");
    } catch (e) { }
  };

  const finalTotal = Math.max(0, totalPrice - discountAmount + (qualifiesFreeShip ? 0 : shippingFee));

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] font-sans antialiased pb-14 lg:pb-0 flex flex-col justify-between">
      <div>
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        {/* Breadcrumb */}
        <div className="bg-white py-3 border-b border-gray-100 shadow-2xs">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
            <Link href="/" className="hover:text-[#1b7dae] transition-colors">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#1b7dae] font-semibold">Giỏ hàng ({totalItems} sản phẩm)</span>
          </div>
        </div>

        <main className="max-w-[1200px] mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 flex items-center gap-2.5">
              <ShoppingBag className="w-6 h-6 text-[#1b7dae]" />
              Giỏ Hàng Tạp Hóa Của Bạn
              <span className="text-xs font-bold text-[#1b7dae] bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                {totalItems} món
              </span>
            </h1>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-bold cursor-pointer self-start sm:self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa tất cả giỏ hàng
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 sm:p-16 text-center border border-gray-100 shadow-sm max-w-lg mx-auto">
              <div className="w-20 h-20 bg-blue-50 text-[#1b7dae] rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-100">
                <ShoppingBag className="w-10 h-10" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-800 mb-2">
                Giỏ hàng của bạn đang trống!
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mb-6 leading-relaxed">
                Hãy chọn những mặt hàng thực phẩm thiết yếu, mì ăn liền, gia vị và đồ uống cho gia đình bạn.
              </p>
              <Link
                href="/collections/all"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                TIẾP TỤC MUA SẮM TẠP HÓA
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Cart Items List */}
              <div className="lg:col-span-8 space-y-4">
                {/* Free Shipping Progress Bar */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-gray-700 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#1b7dae]" />
                      {qualifiesFreeShip ? (
                        <span className="text-emerald-600 font-bold">
                          Bạn đã đủ điều kiện miễn phí giao tiêu chuẩn!
                        </span>
                      ) : (
                        <span>
                          Mua thêm{" "}
                          <strong className="text-[#df4c00]">
                            {formatPrice(freeShipThreshold - totalPrice)}
                          </strong>{" "}
                          để được miễn phí giao tiêu chuẩn (đơn từ {formatPrice(freeShipThreshold)})
                        </span>
                      )}
                    </span>
                    <span className="font-extrabold text-[#1b7dae]">{progressPercent}%</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#1b7dae] to-[#0284c7] h-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Items Table / Cards */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-xs divide-y divide-gray-100 overflow-hidden">
                  {cart.map((item) => {
                    const lineKey = item.lineKey || item.product.id;
                    const unitPrice = Number(item.unitPrice ?? item.product.price ?? 0);
                    const unitDisplay = item.unitLabel || item.product.unit;
                    const maxStock = getCartItemMaxQuantity(item);
                    const atLimit = item.quantity >= maxStock;

                    return (
                      <div
                        key={lineKey}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-gray-50/50 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <Link
                            href={`/products/${item.product.slug || item.product.id}`}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-gray-50 border border-gray-200 shrink-0 flex items-center justify-center p-1"
                          >
                            <img
                              src={item.product.image}
                              alt={item.product.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </Link>
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-[#1b7dae] uppercase tracking-wider block">
                              {item.product.category}
                            </span>
                            <Link
                              href={`/products/${item.product.slug || item.product.id}`}
                              className="font-bold text-xs sm:text-sm text-gray-900 hover:text-[#1b7dae] line-clamp-2 transition-colors"
                            >
                              {item.product.name}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-gray-500">
                              {unitDisplay && (
                                <span>
                                  ĐVT: <strong>{unitDisplay}</strong>
                                </span>
                              )}
                              {typeof item.product.stock === "number" && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                  Kho còn: {item.product.stock}
                                </span>
                              )}
                            </div>
                            <div className="text-xs sm:text-sm font-extrabold text-[#df4c00] mt-1">
                              {formatPrice(unitPrice)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-5 w-full sm:w-auto border-t sm:border-t-0 pt-2 sm:pt-0">
                          {/* Quantity Counter */}
                          <div className="flex flex-col items-center gap-0.5">
                            <div className="flex items-center border border-gray-200 rounded-xl bg-white overflow-hidden shadow-2xs">
                              <button
                                type="button"
                                onClick={() => updateQuantity(lineKey, item.quantity - 1)}
                                className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <CartQuantityInput
                                quantity={item.quantity}
                                max={maxStock}
                                label={`Số lượng ${item.product.name}`}
                                onCommit={(quantity) => updateQuantity(lineKey, quantity)}
                              />
                              <button
                                type="button"
                                disabled={atLimit}
                                onClick={() => updateQuantity(lineKey, item.quantity + 1)}
                                className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                title={atLimit ? "Đã đạt giới hạn tồn kho" : "Tăng số lượng"}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {atLimit && (
                              <span className="text-[10px] text-amber-600 font-semibold">
                                Tối đa tồn kho
                              </span>
                            )}
                          </div>

                          {/* Line Total */}
                          <div className="text-right min-w-[85px]">
                            <span className="text-xs text-gray-400 block sm:hidden">Thành tiền:</span>
                            <span className="font-extrabold text-sm sm:text-base text-gray-900">
                              {formatPrice(unitPrice * item.quantity)}
                            </span>
                          </div>

                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={() => removeFromCart(lineKey)}
                            className="text-gray-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            title="Xóa sản phẩm"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between items-center pt-2">
                  <Link
                    href="/collections/all"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b7dae] hover:underline"
                  >
                    <ArrowLeft className="w-4 h-4" /> Tiếp tục mua sắm
                  </Link>
                  <span className="text-[11px] text-gray-400">
                    Giỏ hàng được tự động lưu trên trình duyệt của bạn
                  </span>
                </div>
              </div>

              {/* Right Column: Order Summary & Voucher */}
              <div className="lg:col-span-4 space-y-5">
                {/* Voucher Box */}
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs space-y-3">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-[#1b7dae]" />
                    Mã Giảm Giá / Voucher
                  </h3>

                  <form onSubmit={handleApplyVoucher} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Nhập mã voucher..."
                      value={voucherCode}
                      onChange={(e) => setVoucherCode(e.target.value)}
                      className="flex-1 px-3.5 py-2 text-xs border border-gray-200 rounded-xl uppercase font-bold focus:outline-hidden focus:border-[#1b7dae]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Áp dụng
                    </button>
                  </form>

                  {/* Dynamic Active Vouchers from VoucherContext */}
                  {availableVouchers.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                        <Ticket className="w-3.5 h-3.5 text-[#1b7dae]" />
                        Mã ưu đãi đang có sẵn ({availableVouchers.length}):
                      </div>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                        {availableVouchers.map((vc) => {
                          const eligible = totalPrice >= vc.minOrder;
                          const isSelected = voucherApplied === vc.code;
                          return (
                            <div
                              key={vc.id}
                              onClick={() => applyCode(vc.code)}
                              className={`p-2.5 rounded-xl border text-[11px] cursor-pointer transition-all flex items-center justify-between gap-2 ${isSelected
                                  ? "border-emerald-500 bg-emerald-50/70"
                                  : eligible
                                    ? "border-blue-200 bg-blue-50/40 hover:border-[#1b7dae]"
                                    : "border-gray-200 bg-gray-50 opacity-75 hover:opacity-100"
                                }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-black text-[#1b7dae]">
                                    {vc.code}
                                  </span>
                                  <span className="font-bold text-gray-800 truncate">
                                    {vc.name}
                                  </span>
                                </div>
                                <div className="text-[10px] text-gray-500">
                                  {vc.minOrder > 0
                                    ? `Đơn tối thiểu ${formatPrice(vc.minOrder)}`
                                    : "Áp dụng mọi đơn hàng"}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-md font-bold text-[10px] ${isSelected
                                    ? "bg-emerald-600 text-white"
                                    : "bg-white text-[#1b7dae] border border-blue-200"
                                  }`}
                              >
                                {isSelected ? "Đang dùng" : "Chọn"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {voucherApplied && !voucherError && (
                    <div className="text-xs text-emerald-600 font-bold flex items-center justify-between gap-1 pt-1 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Đã áp dụng: {voucherApplied}
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveVoucher}
                        className="text-red-500 hover:text-red-700 text-[11px] font-bold underline cursor-pointer"
                      >
                        Bỏ mã
                      </button>
                    </div>
                  )}

                  {voucherError && (
                    <div className="text-xs text-red-600 font-medium pt-1 bg-red-50 px-3 py-2 rounded-xl border border-red-200 flex items-center justify-between gap-2">
                      <span>{voucherError}</span>
                      {voucherApplied && (
                        <button
                          type="button"
                          onClick={handleRemoveVoucher}
                          className="text-red-700 underline text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Bỏ
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Price Summary */}
                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-4">
                  <h3 className="font-bold text-sm text-gray-900 pb-2 border-b border-gray-100">
                    Tóm Tắt Đơn Hàng
                  </h3>

                  <div className="space-y-2.5 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>Tạm tính ({totalItems} món):</span>
                      <span className="font-bold text-gray-800">{formatPrice(totalPrice)}</span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Giảm giá voucher ({voucherApplied}):</span>
                        <span>-{formatPrice(discountAmount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>Phí giao tiêu chuẩn dự kiến:</span>
                      <span>
                        {qualifiesFreeShip ? (
                          <span className="text-emerald-600 font-bold">Miễn phí</span>
                        ) : (
                          <span className="font-semibold text-gray-800">{formatPrice(shippingFee)}</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-baseline justify-between">
                    <div>
                      <span className="font-bold text-sm text-gray-900 block">Tổng thanh toán:</span>
                      <span className="text-[10px] text-gray-400">(Đã bao gồm thuế & phí)</span>
                    </div>
                    <span className="text-xl sm:text-2xl font-black text-[#df4c00]">
                      {formatPrice(finalTotal)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams();
                      if (voucherApplied && !voucherError) {
                        params.set("voucher", voucherApplied);
                        if (discountAmount > 0) params.set("discount", String(discountAmount));
                        if (isFreeship) params.set("freeship", "1");
                      }
                      const qs = params.toString();
                      router.push(`/checkout${qs ? `?${qs}` : ""}`);
                    }}
                    className="w-full py-3.5 px-4 bg-[#1b7dae] hover:bg-[#15638c] text-white font-black text-sm rounded-2xl shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02]"
                  >
                    TIẾN HÀNH ĐẶT HÀNG <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        <Footer />
        <FloatingWidgets />
        <MobileNav isMobileMenuOpen={mobileMenuOpen} setIsMobileMenuOpen={setMobileMenuOpen} />
      </div>
    </div>
  );
}
