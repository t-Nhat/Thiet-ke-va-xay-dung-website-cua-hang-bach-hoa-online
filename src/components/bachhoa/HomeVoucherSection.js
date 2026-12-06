"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Ticket, Copy, Check, ArrowRight } from "lucide-react";
import { useOptionalCart } from "@/context/CartContext";

export function HomeVoucherSection({ vouchers }) {
  const cartCtx = useOptionalCart();
  const [items, setItems] = useState(vouchers && vouchers.length > 0 ? vouchers : []);
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    if (vouchers && vouchers.length > 0) {
      let active = true;
      queueMicrotask(() => {
        if (active) setItems(vouchers);
      });
      return () => {
        active = false;
      };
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
    setCopiedCode(clean);
    setTimeout(() => setCopiedCode((cur) => (cur === clean ? "" : cur)), 2000);
  };

  if (items.length === 0) return null;

  return (
    <section className="max-w-[1200px] mx-auto px-4 mt-8">
      <div className="bg-white rounded-3xl border border-blue-100 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1b7dae] text-[11px] font-black mb-1 border border-blue-100">
              <Ticket className="w-3.5 h-3.5" /> KHO MÃ GIẢM GIÁ BÁCH HÓA ONLINE
            </div>
            <h2 className="text-lg sm:text-xl font-black text-gray-900">
              Săn Voucher Ưu Đãi Mua Sắm Tiết Kiệm
            </h2>
            <p className="text-xs text-gray-500">
              Bấm Lưu mã để sao chép và tự động áp dụng khi thanh toán tại giỏ hàng
            </p>
          </div>

          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-xl bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white border border-blue-200 text-xs font-bold transition-colors shrink-0"
          >
            Dùng tại Giỏ hàng <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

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
