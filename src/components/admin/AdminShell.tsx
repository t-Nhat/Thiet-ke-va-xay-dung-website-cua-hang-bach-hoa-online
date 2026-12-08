"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/account/actions";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Ticket,
  Menu,
  X,
  Store,
  RotateCcw,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAdmin } from "@/context/AdminContext";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/modal";

const ADMIN_NAV_ITEMS = [
  {
    href: "/admin",
    label: "Tổng quan",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/admin/products",
    label: "Sản phẩm",
    icon: Package,
    exact: false,
  },
  {
    href: "/admin/orders",
    label: "Đơn hàng",
    icon: ShoppingCart,
    exact: false,
  },
  {
    href: "/admin/vouchers",
    label: "Voucher",
    icon: Ticket,
    exact: false,
  },
] as const;

const PAGE_TITLES: Record<string, string> = {
  "/admin": "Tổng quan hệ thống",
  "/admin/products": "Quản lý sản phẩm",
  "/admin/orders": "Quản lý đơn hàng",
  "/admin/vouchers": "Quản lý voucher",
};

/**
 * Responsive sidebar + topbar shell dedicated to /admin/* routes.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const { products, orders, vouchers, resetDemoData } = useAdmin();
  const toast = useToast();

  const pendingVerifyCount = orders.filter(
    (o) =>
      o.paymentMethod === "bank_transfer" &&
      o.paymentStatus !== "paid" &&
      o.deliveryStatus !== "cancelled"
  ).length;

  const badgeCounts: Record<string, number | undefined> = {
    "/admin/products": products.length,
    "/admin/orders": pendingVerifyCount > 0 ? pendingVerifyCount : orders.length,
    "/admin/vouchers": vouchers.filter((v) => v.isActive).length,
  };

  const currentTitle = PAGE_TITLES[pathname] ?? "Trang quản trị";

  const isNavActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[#f4f7fa] text-gray-900 flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-gray-100 px-5">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b7dae] text-sm font-black text-white shadow-xs">
              BH
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-bold text-gray-900">
                Admin Bách Hóa Online
              </span>
              <span className="block text-[11px] text-gray-500">
                Cửa Hàng Bách Hóa Online
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Đóng thanh điều hướng"
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-3" aria-label="Điều hướng quản trị">
          <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Quản lý cửa hàng
          </p>

          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href, item.exact);
            const count = badgeCounts[item.href];
            const highlightPending =
              item.href === "/admin/orders" && pendingVerifyCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#1b7dae] text-white shadow-xs"
                    : "text-gray-700 hover:bg-blue-50/70 hover:text-[#1b7dae]"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof count === "number" && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-white/20 text-white"
                        : highlightPending
                          ? "bg-orange-100 text-orange-700"
                          : "bg-gray-100 text-gray-600"
                    )}
                    title={
                      highlightPending
                        ? `${pendingVerifyCount} đơn chuyển khoản cần xác nhận`
                        : undefined
                    }
                  >
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="space-y-2 border-t border-gray-100 p-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:border-[#1b7dae] hover:bg-blue-50/40 hover:text-[#1b7dae]"
          >
            <Store className="h-4 w-4 shrink-0" />
            <span>Xem trang cửa hàng</span>
          </Link>
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Khôi phục dữ liệu mẫu</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu quản trị"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-base font-bold text-gray-900 sm:text-lg">
                {currentTitle}
              </h1>
              <p className="hidden text-xs text-gray-500 sm:block">
                Hệ thống quản trị Cửa Hàng Bách Hóa Online
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {pendingVerifyCount > 0 && (
              <Link
                href="/admin/orders"
                className="hidden items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-100 sm:inline-flex"
              >
                <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
                {pendingVerifyCount} đơn chờ xác nhận CK
              </Link>
            )}
            <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Quản trị viên</span>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-xl px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">
                Đăng xuất
              </button>
            </form>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <ConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          toast.info(
            "Đã khôi phục dữ liệu mẫu",
            "Sản phẩm, đơn hàng và voucher đã về trạng thái ban đầu."
          );
        }}
        title="Khôi phục dữ liệu mẫu"
        message="Toàn bộ thay đổi sản phẩm, đơn hàng và voucher hiện tại trên trình duyệt sẽ được đặt lại về dữ liệu mẫu ban đầu. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Khôi phục"
        variant="primary"
      />
    </div>
  );
}
