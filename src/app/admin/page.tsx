"use client";

import React from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingCart,
  Package,
  Ticket,
  ArrowRight,
  Clock,
  AlertTriangle,
  Landmark,
  Banknote,
} from "lucide-react";

import { useAdmin } from "@/context/AdminContext";
import { formatDateTime, formatVnd } from "@/lib/utils";
import {
  DELIVERY_STATUS_META,
  PAYMENT_METHOD_META,
  PAYMENT_STATUS_META,
} from "@/lib/adminBadges";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import type { AdminOrder } from "@/types/admin";

export default function AdminDashboardPage() {
  const { products, orders, vouchers } = useAdmin();

  const validOrders = orders.filter((o) => o.deliveryStatus !== "cancelled");
  const paidRevenue = validOrders
    .filter((o) => o.paymentStatus === "paid")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const codOrdersCount = orders.filter((o) => o.paymentMethod === "cod").length;
  const bankOrdersCount = orders.filter(
    (o) => o.paymentMethod === "bank_transfer"
  ).length;
  const pendingVerifyCount = orders.filter(
    (o) =>
      o.paymentMethod === "bank_transfer" &&
      o.paymentStatus !== "paid" &&
      o.deliveryStatus !== "cancelled"
  ).length;

  const lowStockProducts = products.filter((p) => p.totalStock <= 15);
  const activeVouchers = vouchers.filter((v) => v.isActive);

  const recentColumns: DataTableColumn<AdminOrder>[] = [
    {
      key: "code",
      header: "Mã đơn",
      render: (order) => (
        <div>
          <span className="font-semibold text-gray-900">{order.code}</span>
          <p className="text-[11px] text-gray-500">
            {formatDateTime(order.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Khách hàng",
      render: (order) => (
        <div>
          <span className="font-medium text-gray-900">
            {order.customerName}
          </span>
          <p className="text-xs text-gray-500">{order.customerPhone}</p>
        </div>
      ),
    },
    {
      key: "payment",
      header: "Thanh toán",
      render: (order) => {
        const method = PAYMENT_METHOD_META[order.paymentMethod];
        const status = PAYMENT_STATUS_META[order.paymentStatus];
        return (
          <div className="flex flex-col items-start gap-1">
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${method.badgeClass}`}
            >
              {method.label}
            </span>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.badgeClass}`}
            >
              {status.label}
            </span>
          </div>
        );
      },
    },
    {
      key: "delivery",
      header: "Giao hàng",
      render: (order) => {
        const delivery = DELIVERY_STATUS_META[order.deliveryStatus];
        return (
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${delivery.badgeClass}`}
          >
            {delivery.label}
          </span>
        );
      },
    },
    {
      key: "total",
      header: "Tổng tiền",
      align: "right",
      render: (order) => (
        <span className="font-bold text-gray-900">
          {formatVnd(order.totalAmount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Doanh thu đã thu
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {formatVnd(paidRevenue)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Tổng giá trị đơn: <strong>{formatVnd(totalRevenue)}</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Tổng đơn hàng
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1b7dae]">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {orders.length}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {pendingVerifyCount > 0 ? (
              <span className="font-semibold text-orange-600">
                {pendingVerifyCount} đơn chờ xác nhận chuyển khoản
              </span>
            ) : (
              "Tất cả chuyển khoản đã đối soát"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Sản phẩm đang bán
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Package className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {products.length}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {lowStockProducts.length > 0 ? (
              <span className="font-semibold text-amber-600">
                {lowStockProducts.length} sản phẩm sắp hết hàng
              </span>
            ) : (
              "Tồn kho ổn định"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Voucher hoạt động
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Ticket className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {activeVouchers.length} / {vouchers.length}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Tổng lượt đã dùng:{" "}
            <strong>
              {vouchers.reduce((sum, v) => sum + v.usedCount, 0)}
            </strong>
          </p>
        </div>
      </div>

      {/* Payment Breakdown & Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-gray-900">
            Phân bổ phương thức thanh toán
          </h2>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/50 p-3">
              <div className="flex items-center gap-2.5">
                <Banknote className="h-4 w-4 text-amber-700" />
                <span className="text-sm font-medium text-gray-800">
                  Thanh toán COD
                </span>
              </div>
              <span className="text-sm font-bold text-amber-800">
                {codOrdersCount} đơn
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/50 p-3">
              <div className="flex items-center gap-2.5">
                <Landmark className="h-4 w-4 text-[#1b7dae]" />
                <span className="text-sm font-medium text-gray-800">
                  Chuyển khoản ngân hàng
                </span>
              </div>
              <span className="text-sm font-bold text-[#1b7dae]">
                {bankOrdersCount} đơn
              </span>
            </div>
          </div>
          <Link
            href="/admin/orders"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1b7dae] hover:underline"
          >
            Đi tới đối soát đơn hàng <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">
              Sản phẩm sắp hết hàng (&le; 15)
            </h2>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="mt-4 text-xs text-gray-500">
              Không có sản phẩm nào dưới mức tồn kho cảnh báo.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {lowStockProducts.slice(0, 4).map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-gray-800">
                    {product.name}
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                    Còn {product.totalStock}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/products"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1b7dae] hover:underline"
          >
            Quản lý kho sản phẩm <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">
              Voucher đang áp dụng
            </h2>
            <Clock className="h-4 w-4 text-[#1b7dae]" />
          </div>
          {activeVouchers.length === 0 ? (
            <p className="mt-4 text-xs text-gray-500">
              Chưa có voucher nào đang hoạt động.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {activeVouchers.slice(0, 4).map((voucher) => (
                <li
                  key={voucher.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[#1b7dae]">
                      {voucher.code}
                    </span>
                    <p className="truncate text-[11px] text-gray-500">
                      {voucher.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-gray-700">
                    {voucher.usedCount}/{voucher.usageLimit}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/vouchers"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1b7dae] hover:underline"
          >
            Quản lý voucher <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">
            Đơn hàng gần đây
          </h2>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b7dae] hover:underline"
          >
            Xem tất cả đơn hàng <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <DataTable
          data={orders.slice(0, 5)}
          columns={recentColumns}
          rowKey={(row) => row.id}
          pageSize={5}
        />
      </div>
    </div>
  );
}
