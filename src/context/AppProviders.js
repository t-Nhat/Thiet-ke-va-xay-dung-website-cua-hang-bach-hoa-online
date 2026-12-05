"use client";
import React, { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { AuthProvider, useAuth } from "./AuthContext";
import { ProductProvider } from "./ProductContext";
import { OrderProvider } from "./OrderContext";
import { CartProvider } from "./CartContext";
import { VoucherProvider } from "./VoucherContext";

function CRMPointsListener() {
  const { awardOrderPoints } = useAuth();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      const { points, orderCode, customerEmail, customerPhone } = e.detail || {};
      if (!points) return;
      const result = awardOrderPoints({
        email: customerEmail,
        phone: customerPhone,
        points,
        orderCode,
      });

      setToast({
        orderCode,
        points,
        userName: result?.userName || "Khách hàng",
        memberLevel: result?.memberLevel || "Thành viên",
        newPoints: result?.newPoints,
      });
    };

    window.addEventListener("bachhoanhungoc_crm_points", handler);
    return () => window.removeEventListener("bachhoanhungoc_crm_points", handler);
  }, [awardOrderPoints]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-sm bg-white border border-amber-300 shadow-2xl rounded-2xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
        <Sparkles className="w-5 h-5" />
      </div>
      <div className="flex-1 text-xs">
        <div className="font-black text-gray-900">
          CRM Cộng Điểm Thành Công!
        </div>
        <p className="text-gray-600 mt-0.5 leading-relaxed">
          Đã cộng <strong className="text-amber-600">+{toast.points} điểm</strong> cho{" "}
          <strong>{toast.userName}</strong> khi hoàn thành đơn{" "}
          <span className="font-mono font-bold text-[#1b7dae]">#{toast.orderCode}</span>.
          {typeof toast.newPoints === "number" && (
            <span className="block text-[11px] text-emerald-700 font-semibold mt-0.5">
              Tổng điểm: {toast.newPoints} điểm • Hạng: {toast.memberLevel}
            </span>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setToast(null)}
        className="text-gray-400 hover:text-gray-700 cursor-pointer"
        aria-label="Đóng thông báo"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function AppProviders({ children }) {
  return (
    <AuthProvider>
      <ProductProvider>
        <OrderProvider>
          <VoucherProvider>
            <CartProvider>
              {children}
              <CRMPointsListener />
            </CartProvider>
          </VoucherProvider>
        </OrderProvider>
      </ProductProvider>
    </AuthProvider>
  );
}
