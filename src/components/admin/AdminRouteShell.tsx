"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AdminShell } from "./AdminShell";

/**
 * Keeps /admin on the full-width 5-tab Dashboard & Excel analytics page,
 * while wrapping sub-pages (/admin/products, /admin/orders, /admin/vouchers)
 * in the dedicated AdminShell sidebar layout.
 */
export function AdminRouteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/admin") {
    return <>{children}</>;
  }
  return <AdminShell>{children}</AdminShell>;
}
