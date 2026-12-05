"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

import {
  INITIAL_ADMIN_ORDERS,
  INITIAL_ADMIN_PRODUCTS,
  INITIAL_ADMIN_VOUCHERS,
} from "@/data/adminMockData";
import type {
  AdminOrder,
  AdminProduct,
  AdminVoucher,
  DeliveryStatus,
  ProductInput,
  VoucherInput,
} from "@/types/admin";

const STORAGE_KEYS = {
  products: "bhnn_admin_products_v1",
  orders: "bhnn_admin_orders_v1",
  vouchers: "bhnn_admin_vouchers_v1",
} as const;

interface AdminContextValue {
  products: AdminProduct[];
  orders: AdminOrder[];
  vouchers: AdminVoucher[];
  addProduct: (input: ProductInput) => AdminProduct;
  updateProduct: (id: string, input: ProductInput) => void;
  deleteProduct: (id: string) => void;
  confirmBankTransferPayment: (orderId: string, reference?: string) => void;
  updateOrderDeliveryStatus: (orderId: string, status: DeliveryStatus) => void;
  addVoucher: (input: VoucherInput) => AdminVoucher;
  updateVoucher: (id: string, input: VoucherInput) => void;
  toggleVoucherStatus: (id: string) => void;
  deleteVoucher: (id: string) => void;
  resetDemoData: () => void;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

/**
 * Provides persistent client-side state for admin products, orders, and vouchers.
 */
export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<AdminProduct[]>(
    INITIAL_ADMIN_PRODUCTS
  );
  const [orders, setOrders] = useState<AdminOrder[]>(INITIAL_ADMIN_ORDERS);
  const [vouchers, setVouchers] = useState<AdminVoucher[]>(
    INITIAL_ADMIN_VOUCHERS
  );
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage asynchronously after mount to avoid hydration mismatch
  // and avoid synchronous setState inside an effect.
  useEffect(() => {
    const timer = setTimeout(() => {
      setProducts(readStorage(STORAGE_KEYS.products, INITIAL_ADMIN_PRODUCTS));
      setOrders(readStorage(STORAGE_KEYS.orders, INITIAL_ADMIN_ORDERS));
      setVouchers(readStorage(STORAGE_KEYS.vouchers, INITIAL_ADMIN_VOUCHERS));
      setHydrated(true);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE_KEYS.products, products);
  }, [products, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE_KEYS.orders, orders);
  }, [orders, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE_KEYS.vouchers, vouchers);
  }, [vouchers, hydrated]);

  const addProduct = (input: ProductInput): AdminProduct => {
    const newProduct: AdminProduct = {
      ...input,
      id: `prod-${Date.now()}`,
      soldCount: input.soldCount ?? 0,
    };
    setProducts((prev) => [newProduct, ...prev]);
    return newProduct;
  };

  const updateProduct = (id: string, input: ProductInput) => {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...input,
              soldCount: input.soldCount ?? item.soldCount,
            }
          : item
      )
    );
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  };

  const confirmBankTransferPayment = (orderId: string, reference?: string) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id !== orderId || ord.paymentMethod !== "bank_transfer") {
          return ord;
        }
        return {
          ...ord,
          paymentStatus: "paid",
          paidAt: nowIso,
          transferReference: reference?.trim() || ord.transferReference,
          // Advance pending orders into preparing once payment is verified
          deliveryStatus:
            ord.deliveryStatus === "pending" ? "preparing" : ord.deliveryStatus,
        };
      })
    );
  };

  const updateOrderDeliveryStatus = (
    orderId: string,
    status: DeliveryStatus
  ) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id !== orderId) return ord;
        const markCodPaid =
          ord.paymentMethod === "cod" &&
          status === "delivered" &&
          ord.paymentStatus !== "paid";
        return {
          ...ord,
          deliveryStatus: status,
          paymentStatus: markCodPaid ? "paid" : ord.paymentStatus,
          paidAt: markCodPaid ? nowIso : ord.paidAt,
        };
      })
    );
  };

  const addVoucher = (input: VoucherInput): AdminVoucher => {
    const newVoucher: AdminVoucher = {
      ...input,
      id: `voucher-${Date.now()}`,
      code: input.code.trim().toUpperCase(),
      usedCount: input.usedCount ?? 0,
    };
    setVouchers((prev) => [newVoucher, ...prev]);
    return newVoucher;
  };

  const updateVoucher = (id: string, input: VoucherInput) => {
    setVouchers((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...input,
              code: input.code.trim().toUpperCase(),
              usedCount: input.usedCount ?? item.usedCount,
            }
          : item
      )
    );
  };

  const toggleVoucherStatus = (id: string) => {
    setVouchers((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isActive: !item.isActive } : item
      )
    );
  };

  const deleteVoucher = (id: string) => {
    setVouchers((prev) => prev.filter((item) => item.id !== id));
  };

  const resetDemoData = () => {
    setProducts(INITIAL_ADMIN_PRODUCTS);
    setOrders(INITIAL_ADMIN_ORDERS);
    setVouchers(INITIAL_ADMIN_VOUCHERS);
    writeStorage(STORAGE_KEYS.products, INITIAL_ADMIN_PRODUCTS);
    writeStorage(STORAGE_KEYS.orders, INITIAL_ADMIN_ORDERS);
    writeStorage(STORAGE_KEYS.vouchers, INITIAL_ADMIN_VOUCHERS);
  };

  return (
    <AdminContext.Provider
      value={{
        products,
        orders,
        vouchers,
        addProduct,
        updateProduct,
        deleteProduct,
        confirmBankTransferPayment,
        updateOrderDeliveryStatus,
        addVoucher,
        updateVoucher,
        toggleVoucherStatus,
        deleteVoucher,
        resetDemoData,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

/**
 * Accesses admin state and mutations inside AdminProvider.
 */
export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error("useAdmin must be used within an AdminProvider");
  }
  return context;
}
