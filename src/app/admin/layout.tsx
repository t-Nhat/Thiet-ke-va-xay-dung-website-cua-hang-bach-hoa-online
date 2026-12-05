import type { Metadata } from "next";

import { ToastProvider } from "@/components/ui/toast";
import { AdminProvider } from "@/context/AdminContext";
import { AdminRouteShell } from "@/components/admin/AdminRouteShell";

export const metadata: Metadata = {
  title: "Quản trị | Cửa Hàng Bách Hóa Online",
  description:
    "Trang quản trị sản phẩm, đơn hàng, voucher, CRM và xuất Excel của Cửa Hàng Bách Hóa Online.",
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ToastProvider>
      <AdminProvider>
        <AdminRouteShell>{children}</AdminRouteShell>
      </AdminProvider>
    </ToastProvider>
  );
}
