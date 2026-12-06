"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Ticket, Copy, Check, Search, CheckCircle2, AlertCircle, Tag } from "lucide-react";
import { useOptionalCart } from "@/context/CartContext";

export function HomeVoucherSection({ vouchers }) {
  const cartCtx = useOptionalCart();
  const [items, setItems] = useState(vouchers && vouchers.length > 0 ? vouchers : []);
  const [copiedCode, setCopiedCode] = useState("");
  const [checkCode, setCheckCode] = useState("");
  const [checkOrderTotal, setCheckOrderTotal] = useState(200000);
  const [checkResult, setCheckResult] = useState(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (vouchers && vouchers.length > 0) {
      setItems(vouchers);
      return;
    }
    let mounted = true;
    fetch("/api/vouchers?activeOnly=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && Array.isArray(json?.data)) {
          setItems(json.data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [vouchers]);

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const runVoucherCheck = async (rawCode, orderTotalValue = checkOrderTotal) => {
    const normalized = String(rawCode || "").trim().toUpperCase();
    if (!normalized) {
      setCheckResult({
        valid: false,
        message: "Vui lòng nhập mã giảm giá hoặc bấm Lưu mã bên dưới để kiểm tra.",
      });
      return;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/vouchers/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: normalized,
          orderTotal: Number(orderTotalValue) || 0,
        }),
      });
      const json = await res.json();
      setCheckResult(json);
    } catch {
      setCheckResult({ valid: false, message: "Không thể kiểm tra mã lúc này." });
    } finally {
      setChecking(false);
    }
  };

  const handleCopy = (code) => {
    const clean = String(code || "").trim().toUpperCase();
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(clean).catch(() => {});
      }
    } catch {}
    try {
      localStorage.setItem("bachhoanhungoc_cart_voucher", clean);
    } catch {}
    cartCtx?.setAppliedVoucherCode?.(clean);
    setCheckCode(clean);
    setCopiedCode(clean);
    runVoucherCheck(clean, checkOrderTotal);
    setTimeout(() => setCopiedCode((cur) => (cur === clean ? "" : cur)), 2000);
  };

  const handleCheckVoucher = async (e) => {
    e.preventDefault();
    await runVoucherCheck(checkCode, checkOrderTotal);
  };

  if (items.length === 0) return null;

  return (
    <section className="max-w-[1200px] mx-auto px-4 mt-8">
      <div className="bg-white rounded-3xl border border-blue-100 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1b7dae] text-[11px] font-black mb-1 border border-blue-100">
              <Ticket className="w-3.5 h-3.5" /> KHO MÃ GIẢM GIÁ BÁCH HÓA ONLINE
            </div>
            <h2 className="text-lg sm:text-xl font-black text-gray-900">
              Săn Voucher Ưu Đãi Mua Sắm Tiết Kiệm
            </h2>
            <p className="text-xs text-gray-500">
              Sao chép hoặc kiểm tra điều kiện áp dụng trước khi thanh toán tại giỏ hàng
            </p>
          </div>

          {/* Quick API Voucher Checker */}
          <form
            onSubmit={handleCheckVoucher}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-gray-200 text-xs"
          >
            <Tag className="w-4 h-4 text-[#1b7dae] ml-1.5 hidden sm:block shrink-0" />
            <input
              type="text"
              placeholder="Nhập mã kiểm tra..."
              value={checkCode}
              onChange={(e) => setCheckCode(e.target.value.toUpperCase())}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white uppercase font-mono font-bold w-36 focus:outline-hidden focus:border-[#1b7dae]"
            />
            <input
              type="number"
              min={0}
              step={10000}
              value={checkOrderTotal}
              onChange={(e) => setCheckOrderTotal(Number(e.target.value))}
              title="Giá trị đơn thử kiểm tra (VND)"
              className="px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white font-semibold w-28 focus:outline-hidden focus:border-[#1b7dae]"
            />
            <button
              type="submit"
              disabled={checking}
              className="px-3.5 py-1.5 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" />
              {checking ? "Đang kiểm..." : "Kiểm tra mã"}
            </button>
          </form>
        </div>

        {checkResult && (
          <div
            className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              checkResult.valid
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {checkResult.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>
                {checkResult.message}
                {checkResult.valid && checkResult.voucher?.endDate && (
                  <span className="ml-2 text-[11px] opacity-80">
                    (HSD: {checkResult.voucher.endDate} • Còn{" "}
                    {checkResult.voucher.usageLimit - checkResult.voucher.usedCount} lượt)
                  </span>
                )}
              </span>
            </div>
            {checkResult.valid && checkResult.voucher && (
              <Link
                href={`/cart`}
                onClick={() => handleCopy(checkResult.voucher.code)}
                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold shrink-0"
              >
                Dùng tại Giỏ hàng
              </Link>
            )}
          </div>
        )}

        {/* Voucher Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {items.slice(0, 8).map((vc) => {
            const remaining = Math.max(0, (vc.usageLimit || 0) - (vc.usedCount || 0));
            const isCopied = copiedCode === vc.code;

            return (
              <div
                key={vc.id}
                className="relative rounded-2xl border-2 border-dashed border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-amber-50/40 p-4 flex flex-col justify-between gap-3 hover:border-[#1b7dae] transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#1b7dae] text-white font-mono font-black text-xs">
                      {vc.code}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Còn {remaining} lượt
                    </span>
                  </div>

                  <h3 className="font-extrabold text-sm text-gray-900">{vc.name}</h3>
                  <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">
                    {vc.description}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2 text-[11px]">
                  <div className="text-gray-500">
                    <div>
                      Đơn từ:{" "}
                      <strong className="text-gray-800">
                        {vc.minOrder > 0 ? formatPrice(vc.minOrder) : "0₫"}
                      </strong>
                    </div>
                    <div className="text-[10px]">HSD: {vc.endDate}</div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(vc.code)}
                      className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                        isCopied
                          ? "bg-emerald-600 text-white"
                          : "bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white border border-blue-200"
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3" /> Đã lưu
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Lưu mã
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
