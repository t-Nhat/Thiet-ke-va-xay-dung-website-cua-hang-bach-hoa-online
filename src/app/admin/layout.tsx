import type { Metadata } from "next";

import { ToastProvider } from "@/components/ui/toast";
import { AdminProvider } from "@/context/AdminContext";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Quản trị | Bách Hóa Tổng Hợp Như Ngọc",
  description:
    "Trang quản trị sản phẩm, đơn hàng và voucher của Bách Hóa Tổng Hợp Như Ngọc.",
};

/**
 * Isolated layout for all /admin/* pages with sidebar navigation and shared admin state.
 */
export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ToastProvider>
      <AdminProvider>
        <AdminShell>{children}</AdminShell>
      </AdminProvider>
    </ToastProvider>
  );
}
