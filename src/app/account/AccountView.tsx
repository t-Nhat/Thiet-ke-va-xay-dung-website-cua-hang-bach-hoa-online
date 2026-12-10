"use client";

import React, { useState, useActionState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  User,
  Package,
  MapPin,
  ExternalLink,
  LogOut,
} from "lucide-react";
import { TopHeader } from "@/components/bachhoa/TopHeader";
import { Header } from "@/components/bachhoa/Header";
import { Navbar } from "@/components/bachhoa/Navbar";
import { Footer } from "@/components/bachhoa/Footer";
import { FloatingWidgets } from "@/components/bachhoa/FloatingWidgets";
import { MobileNav } from "@/components/bachhoa/MobileNav";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";
import { formatDateTime, formatVnd } from "@/lib/utils";

import { logout, updateProfile } from "./actions";

type Profile = {
  id: string; name: string; email: string; phone: string; birthDate: string; address: string; role: string;
};

type OrderRow = {
  id: string; code: string; createdAt: string; date: string; items: string; total: string;
  status: string; method: string; payment: string;
  trackingHref?: string;
};

type StoreOrder = {
  id: string;
  code: string;
  createdAt: string;
  total: number;
  orderStatus: string;
  paymentMethod?: string;
  paymentStatus?: string;
  items?: { product?: { name?: string }; productName?: string; quantity: number }[];
};

const storeOrderStatus: Record<string, string> = {
  pending: "Chờ xác nhận",
  preparing: "Đang soạn hàng",
  photo_sent: "Đã xuất kho",
  delivering: "Đang giao",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};

const storePaymentMethod: Record<string, string> = {
  cod: "COD",
  vietqr: "VietQR",
  bank_transfer: "Chuyển khoản",
  vnpay: "VNPay Sandbox",
  momo: "MoMo Sandbox",
};

function storeOrderRow(order: StoreOrder): OrderRow {
  return {
    id: order.id,
    code: order.code,
    createdAt: order.createdAt,
    date: formatDateTime(order.createdAt),
    items: (order.items ?? []).map((item) => `${item.product?.name || item.productName || "Sản phẩm"} × ${item.quantity}`).join(", "),
    total: formatVnd(order.total),
    status: storeOrderStatus[order.orderStatus] || order.orderStatus,
    method: storePaymentMethod[order.paymentMethod ?? ""] || "—",
    payment: order.paymentStatus === "paid" ? "Đã thanh toán"
      : order.paymentStatus === "refunded" ? "Đã hoàn tiền" : "Chờ thanh toán",
    trackingHref: `/order-tracking?code=${encodeURIComponent(order.code)}`,
  };
}

const accountTabs = [
  { id: "profile", href: "/account", label: "Thông tin tài khoản", Icon: User },
  { id: "orders", href: "/account?tab=orders", label: "Lịch sử mua hàng", Icon: Package },
  { id: "addresses", href: "/account?tab=addresses", label: "Sổ địa chỉ nhận hàng", Icon: MapPin },
] as const;

export default function AccountView({
  profile,
  orders: savedOrders,
  activeTab,
}: {
  profile: Profile;
  orders: OrderRow[];
  activeTab: (typeof accountTabs)[number]["id"];
}) {
  const [message, save, saving] = useActionState(updateProfile, "");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { currentUser } = useAuth();
  const { orders: storeOrders } = useOrders();
  const ordersById = new Map(savedOrders.map((order) => [order.id, order]));
  if (profile.role === "CUSTOMER" && currentUser?.id === profile.id) {
    for (const order of storeOrders as StoreOrder[]) {
      ordersById.set(order.id, storeOrderRow(order));
    }
  }
  const orders = Array.from(ordersById.values()).sort(
    (first, second) => second.createdAt.localeCompare(first.createdAt)
  );

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#141414] font-sans antialiased pb-14 lg:pb-0">
      <TopHeader />
      <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
      <Navbar />

      {/* Breadcrumb */}
      <div className="bg-white py-3 border-b border-gray-100 shadow-2xs">
        <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
          <Link href="/" className="hover:text-[#1b7dae] transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#1b7dae] font-semibold">Tài khoản của tôi</span>
        </div>
      </div>

      <main className="max-w-[1200px] mx-auto px-4 py-8">
        <h1 className="text-xl sm:text-2xl font-bold text-[#212b36] mb-6">
          Trang tài khoản khách hàng
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="md:col-span-1 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs text-center">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-[#1b7dae] flex items-center justify-center mx-auto mb-3 font-bold text-xl border-2 border-[#1b7dae]">
                {profile.name.slice(0, 1).toUpperCase()}
              </div>
              <h3 className="font-bold text-gray-900 text-sm">
                {profile.name}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">{profile.email}</p>
              <div className="mt-3 inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 text-[11px] font-semibold rounded-full border border-amber-200">
                {profile.role === "ADMIN" ? "Quản trị viên" : "Khách hàng"}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
              <nav className="divide-y divide-gray-100 text-xs sm:text-sm font-medium">
                {accountTabs.map(({ id, href, label, Icon }) => (
                  <Link
                    key={id}
                    href={href}
                    aria-current={activeTab === id ? "page" : undefined}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors ${activeTab === id
                      ? "bg-blue-50/70 text-[#1b7dae] font-bold"
                      : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}{id === "orders" && ` (${orders.length})`}
                  </Link>
                ))}

                <form action={logout}><button type="submit"
                  className="w-full flex items-center gap-3 px-4 py-3 text-left text-red-500 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button></form>
              </nav>
            </div>
          </div>

          {/* Main Content Pane */}
          <div className="md:col-span-3">
            {activeTab === "profile" && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-6">
                <div className="border-b border-gray-100 pb-4">
                  <h2 className="text-base font-bold text-gray-900">
                    Hồ sơ cá nhân
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Quản lý thông tin hồ sơ để bảo mật tài khoản
                  </p>
                </div>

                <form action={save} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                  <div>
                    <label className="block text-gray-500 mb-1">Họ và tên</label>
                    <input
                      type="text"
                      name="name" required maxLength={100} defaultValue={profile.name}
                      className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-500 mb-1">Số điện thoại</label>
                    <input
                      type="text"
                      name="phone" required maxLength={32} defaultValue={profile.phone}
                      className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-500 mb-1">Email</label>
                    <input
                      type="email"
                      value={profile.email}
                      disabled
                      className="w-full p-2.5 rounded-xl border border-gray-100 bg-gray-50 text-gray-500"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-500 mb-1">Ngày sinh</label>
                    <input
                      type="date"
                      name="birthDate" defaultValue={profile.birthDate}
                      className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                    />
                  </div>
                  <label className="sm:col-span-2 text-gray-500">
                    Địa chỉ nhận hàng
                    <input name="address" maxLength={500} defaultValue={profile.address}
                      className="mt-1 block w-full p-2.5 rounded-xl border border-gray-200 text-gray-800" />
                  </label>
                  <div className="pt-2">
                    <button
                      type="submit" disabled={saving}
                      className="px-6 py-2.5 bg-[#1b7dae] text-white rounded-xl font-bold text-xs sm:text-sm hover:bg-[#145d82] transition-colors cursor-pointer shadow-xs"
                    >
                      LƯU THAY ĐỔI
                    </button>
                    <p role="status" className="mt-2">{message}</p>
                  </div>
                </form>
              </div>
            )}

            {activeTab === "orders" && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6">
                <div className="border-b border-gray-100 pb-4 mb-4 flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      Lịch sử mua hàng
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Theo dõi tình trạng đơn đặt hàng tại Cửa Hàng Bách Hóa Online
                    </p>
                  </div>
                  <Link
                    href="/collections/all"
                    className="text-xs font-semibold text-[#1b7dae] hover:underline flex items-center gap-1"
                  >
                    Mua thêm <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-gray-600 border-b border-gray-100">
                        <th className="p-3">Mã đơn</th>
                        <th className="p-3">Ngày đặt</th>
                        <th className="p-3">Chi tiết hàng</th>
                        <th className="p-3">Tổng tiền</th>
                        <th className="p-3">Giao hàng</th>
                        <th className="p-3">Phương thức</th>
                        <th className="p-3">Thanh toán</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {orders.length === 0 && <tr><td colSpan={7} className="p-4">Bạn chưa có đơn hàng.</td></tr>}
                      {orders.map((order) => (
                        <tr key={order.id} className="hover:bg-gray-50/50">
                          <td className="p-3 font-bold text-[#1b7dae]">
                            {order.trackingHref
                              ? <Link href={order.trackingHref} className="hover:underline">{order.code}</Link>
                              : order.code}
                          </td>
                          <td className="p-3 text-gray-600">{order.date}</td>
                          <td className="p-3 text-gray-800 min-w-[160px]">
                            {order.items}
                          </td>
                          <td className="p-3 font-bold text-gray-900">
                            {order.total}
                          </td>
                          <td className="p-3">
                            {order.status}
                          </td>
                          <td className="p-3">{order.method}</td>
                          <td className="p-3">{order.payment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "addresses" && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
                <div className="border-b border-gray-100 pb-4 flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      Sổ địa chỉ nhận hàng
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Địa chỉ dùng để nhận hàng nhanh chóng
                    </p>
                  </div>
                  <Link
                    href="/account"
                    className="px-3.5 py-1.5 bg-[#1b7dae] text-white rounded-lg text-xs font-semibold hover:bg-[#145d82] cursor-pointer"
                  >
                    Sửa địa chỉ
                  </Link>
                </div>

                <div className="border border-blue-200 bg-blue-50/30 rounded-xl p-4 relative">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-bold text-sm text-gray-900">
                      {profile.name}
                    </span>
                    <span className="text-xs text-gray-500">| {profile.phone}</span>
                    <span className="px-2 py-0.5 bg-blue-100 text-[#1b7dae] text-[10px] font-semibold rounded-md ml-auto">
                      Mặc định
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {profile.address || "Bạn chưa thêm địa chỉ nhận hàng."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
      <FloatingWidgets />
      <MobileNav
        isMobileMenuOpen={mobileMenuOpen}
        setIsMobileMenuOpen={setMobileMenuOpen}
      />
    </div>
  );
}
