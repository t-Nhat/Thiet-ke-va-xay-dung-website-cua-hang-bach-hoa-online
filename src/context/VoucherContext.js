"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { DEFAULT_VOUCHERS } from "@/data/voucherData";

const VoucherContext = createContext(undefined);

export function VoucherProvider({ children }) {
  const [vouchers, setVouchers] = useState(DEFAULT_VOUCHERS);

  const fetchVouchers = async () => {
    try {
      const res = await fetch("/api/vouchers");
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data) && json.data.length > 0) {
          setVouchers(json.data);
          try {
            localStorage.setItem("bachhoanhungoc_vouchers", JSON.stringify(json.data));
          } catch {}
          return;
        }
      }
    } catch (e) {
      console.warn("API /api/vouchers unreachable, fallback to localStorage:", e);
    }

    try {
      const saved = localStorage.getItem("bachhoanhungoc_vouchers");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setVouchers(parsed);
          return;
        }
      }
      localStorage.setItem("bachhoanhungoc_vouchers", JSON.stringify(DEFAULT_VOUCHERS));
    } catch {}
  };

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchVouchers();
    });
    return () => {
      active = false;
    };
  }, []);

  const saveVouchersLocal = (updated) => {
    setVouchers(updated);
    try {
      localStorage.setItem("bachhoanhungoc_vouchers", JSON.stringify(updated));
    } catch {}
  };

  /**
   * Synchronous client-side voucher validation (instant UX feedback).
   */
  const validateVoucher = (code, orderTotal) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { valid: false, voucher: null, discount: 0, message: "Vui lòng nhập mã giảm giá." };
    }

    const vc = vouchers.find((v) => v.code === cleanCode);
    if (!vc) {
      return { valid: false, voucher: null, discount: 0, message: "Mã giảm giá không tồn tại." };
    }
    if (!vc.isActive) {
      return { valid: false, voucher: vc, discount: 0, message: "Mã giảm giá đã ngừng hoạt động." };
    }
    if (vc.usedCount >= vc.usageLimit) {
      return { valid: false, voucher: vc, discount: 0, message: "Mã giảm giá đã hết lượt sử dụng." };
    }

    const now = new Date();
    const startStr = String(vc.startDate || "2026-01-01").slice(0, 10);
    const endStr = String(vc.endDate || "2026-12-31").slice(0, 10);
    const start = new Date(`${startStr}T00:00:00`);
    const end = new Date(`${endStr}T23:59:59`);
    if (now < start || now > end) {
      return { valid: false, voucher: vc, discount: 0, message: "Mã giảm giá đã hết hạn hoặc chưa bắt đầu." };
    }

    if (orderTotal < vc.minOrder) {
      const fmt = new Intl.NumberFormat("vi-VN").format(vc.minOrder) + "₫";
      return {
        valid: false,
        voucher: vc,
        discount: 0,
        message: `Đơn hàng tối thiểu ${fmt} để sử dụng mã này.`,
      };
    }

    let discount = 0;
    if (vc.type === "percent") {
      discount = Math.round(orderTotal * (vc.value / 100));
      if (vc.maxDiscount && discount > vc.maxDiscount) {
        discount = vc.maxDiscount;
      }
    } else if (vc.type === "fixed") {
      discount = Math.min(orderTotal, vc.value);
    } else if (vc.type === "freeship") {
      discount = 0;
    }

    return {
      valid: true,
      voucher: vc,
      discount,
      message:
        vc.type === "freeship"
          ? "Áp dụng thành công: Miễn phí giao hàng!"
          : `Áp dụng thành công: Giảm ${new Intl.NumberFormat("vi-VN").format(discount)}₫`,
    };
  };

  /**
   * Server-verified voucher check against PostgreSQL / API /api/vouchers/check.
   */
  const checkVoucherApi = async (code, orderTotal) => {
    try {
      const res = await fetch("/api/vouchers/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, orderTotal }),
      });
      const data = await res.json().catch(() => null);
      if (data && typeof data.valid === "boolean") {
        return data;
      }
    } catch {}
    return validateVoucher(code, orderTotal);
  };

  const useVoucher = async (code) => {
    const clean = code.trim().toUpperCase();
    const updated = vouchers.map((v) =>
      v.code === clean ? { ...v, usedCount: v.usedCount + 1 } : v
    );
    saveVouchersLocal(updated);

    try {
      await fetch("/api/vouchers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, incrementUsage: true }),
      });
    } catch {}
  };

  const addVoucher = async (data) => {
    const id = `vc-${Date.now()}`;
    const newVoucher = {
      ...data,
      id,
      code: data.code.trim().toUpperCase(),
      usedCount: 0,
    };
    saveVouchersLocal([newVoucher, ...vouchers]);

    try {
      await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newVoucher),
      });
    } catch {}
  };

  const updateVoucher = async (id, data) => {
    const updated = vouchers.map((v) =>
      v.id === id
        ? { ...v, ...data, code: data.code ? data.code.trim().toUpperCase() : v.code }
        : v
    );
    saveVouchersLocal(updated);

    try {
      await fetch("/api/vouchers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...data }),
      });
    } catch {}
  };

  const deleteVoucher = async (id) => {
    saveVouchersLocal(vouchers.filter((v) => v.id !== id));
    try {
      await fetch(`/api/vouchers?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch {}
  };

  const toggleVoucherActive = async (id) => {
    const target = vouchers.find((v) => v.id === id);
    if (!target) return;
    const nextActive = !target.isActive;
    saveVouchersLocal(
      vouchers.map((v) => (v.id === id ? { ...v, isActive: nextActive } : v))
    );
    try {
      await fetch("/api/vouchers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isActive: nextActive }),
      });
    } catch {}
  };

  const resetVouchers = async () => {
    saveVouchersLocal(DEFAULT_VOUCHERS);
    try {
      await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
    } catch {}
  };

  return (
    <VoucherContext.Provider
      value={{
        vouchers,
        validateVoucher,
        checkVoucherApi,
        useVoucher,
        addVoucher,
        updateVoucher,
        deleteVoucher,
        toggleVoucherActive,
        resetVouchers,
        refreshVouchers: fetchVouchers,
      }}
    >
      {children}
    </VoucherContext.Provider>
  );
}

export function useVouchers() {
  const context = useContext(VoucherContext);
  if (!context) {
    throw new Error("useVouchers must be used within a VoucherProvider");
  }
  return context;
}
