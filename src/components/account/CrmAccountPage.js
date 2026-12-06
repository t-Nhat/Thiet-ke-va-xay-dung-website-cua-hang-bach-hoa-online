"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ChevronRight,
  User,
  Package,
  MapPin,
  LogOut,
  ShoppingBag,
  Clock,
  ArrowRight,
  LayoutDashboard,
  CheckCircle2,
  Sparkles,
  Plus,
  Trash2,
  XCircle,
  Award,
  Star,
} from "lucide-react";
import { TopHeader } from "@/components/bachhoa/TopHeader";
import { Header } from "@/components/bachhoa/Header";
import { Navbar } from "@/components/bachhoa/Navbar";
import { Footer } from "@/components/bachhoa/Footer";
import { FloatingWidgets } from "@/components/bachhoa/FloatingWidgets";
import { MobileNav } from "@/components/bachhoa/MobileNav";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";

const PAYMENT_SHORT_LABELS = {
  cod: "COD",
  vietqr: "VietQR",
  vnpay: "VNPay",
  momo: "MoMo",
};

const TIERS = [
  { name: "Thành viên Mới", min: 0 },
  { name: "Thành viên Thân Thiết", min: 100 },
  { name: "Bạc", min: 500 },
  { name: "Vàng", min: 1000 },
  { name: "Kim Cương", min: 2000 },
];

export default function AccountPage() {
  const {
    currentUser,
    isAuthenticated,
    isAdmin,
    updateProfile,
    logout,
    demoLogin,
    getPointsHistory,
  } = useAuth();
  const { orders, cancelOrder } = useOrders();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("orders");

  // Profile edit state synced with currentUser
  const [editName, setEditName] = useState("Nguyễn Văn Tuấn");
  const [editPhone, setEditPhone] = useState("0908123456");
  const [editAddress, setEditAddress] = useState("125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState("Nhà riêng");
  const [newAddrRecipient, setNewAddrRecipient] = useState("");
  const [newAddrPhone, setNewAddrPhone] = useState("");
  const [newAddrDetail, setNewAddrDetail] = useState("");

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setEditName(currentUser.name || "");
      setEditPhone(currentUser.phone || "");
      setEditAddress(currentUser.address || "");
    });
    return () => {
      active = false;
    };
  }, [currentUser]);

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            Tiếp nhận đơn
          </span>
        );
      case "preparing":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#1b7dae] border border-blue-200">
            Kho đang soạn hàng
          </span>
        );
      case "photo_sent":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            Đã đóng thùng xuất kho
          </span>
        );
      case "delivering":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            Shipper đang giao hàng
          </span>
        );
      case "completed":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Giao thành công
          </span>
        );
      case "cancelled":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
            Đã hủy đơn
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-50 text-gray-700">
            {status}
          </span>
        );
    }
  };

  const pointsHistory = getPointsHistory();
  const currentPoints = currentUser?.points ?? 450;
  const nextTier = TIERS.find((t) => t.min > currentPoints) || null;
  const tierProgress = nextTier ? Math.min(100, Math.round((currentPoints / nextTier.min) * 100)) : 100;

  const addresses =
    currentUser?.addresses && currentUser.addresses.length > 0
      ? currentUser.addresses
      : [
        {
          id: "addr-default",
          label: "Mặc định",
          recipientName: currentUser?.name || editName,
          phone: currentUser?.phone || editPhone,
          address: currentUser?.address || editAddress,
          isDefault: true,
        },
      ];

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!newAddrDetail.trim()) return;
    const nextAddr = {
      id: `addr-${Date.now()}`,
      label: newAddrLabel.trim() || "Địa chỉ khác",
      recipientName: newAddrRecipient.trim() || currentUser?.name || editName,
      phone: newAddrPhone.trim() || currentUser?.phone || editPhone,
      address: newAddrDetail.trim(),
      isDefault: false,
    };
    await updateProfile({ addresses: [...addresses, nextAddr] });
    setNewAddrDetail("");
    setNewAddrRecipient("");
    setNewAddrPhone("");
    setShowAddrForm(false);
  };

  const handleSetDefaultAddress = async (addr) => {
    const updated = addresses.map((a) => ({ ...a, isDefault: a.id === addr.id }));
    await updateProfile({ addresses: updated, address: addr.address });
  };

  const handleDeleteAddress = async (id) => {
    const filtered = addresses.filter((a) => a.id !== id);
    await updateProfile({ addresses: filtered });
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] font-sans antialiased pb-14 lg:pb-0 flex flex-col justify-between">
      <div>
        <TopHeader />
        <Header onToggleMobileMenu={() => setMobileMenuOpen(true)} />
        <Navbar />

        <div className="bg-white py-3 border-b border-gray-100 shadow-2xs">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center gap-2 text-xs sm:text-sm text-gray-500">
            <Link href="/" className="hover:text-[#1b7dae] transition-colors">
              Trang chủ
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#1b7dae] font-semibold">Tài khoản khách hàng</span>
          </div>
        </div>

        <main className="max-w-[1200px] mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">
              Quản Lý Tài Khoản Khách Hàng
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {!isAuthenticated && (
                <>
                  <Link
                    href="/account/login"
                    className="px-3.5 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white text-xs font-bold transition-colors"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/account/register"
                    className="px-3.5 py-2 rounded-xl border border-[#1b7dae] text-[#1b7dae] hover:bg-blue-50 text-xs font-bold transition-colors"
                  >
                    Đăng ký
                  </Link>
                  <button
                    type="button"
                    onClick={() => demoLogin("customer")}
                    className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white border border-blue-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Đăng nhập Khách mẫu (Tuấn)
                  </button>
                  <button
                    type="button"
                    onClick={() => demoLogin("admin")}
                    className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Đăng nhập Admin mẫu
                  </button>
                </>
              )}
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#1b7dae] hover:bg-[#15638c] text-white rounded-xl text-xs font-bold shadow-md transition-all"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Đến Trang Quản Trị Admin
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Sidebar */}
            <div className="md:col-span-1 space-y-4">
              <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-xs text-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#1b7dae] to-[#0284c7] text-white flex items-center justify-center mx-auto mb-3 font-bold text-2xl shadow-md">
                  {currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : "KH"}
                </div>
                <h3 className="font-bold text-gray-900 text-sm">
                  {currentUser?.name || "Khách vãng lai (Chưa đăng nhập)"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {currentUser?.email || "Đăng nhập để tích điểm CRM"}
                </p>
                <div className="mt-3 inline-flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-700 text-[11px] font-bold rounded-full border border-amber-200">
                  ★ {currentUser?.memberLevel || "Thành viên Mới"} ({currentPoints} điểm)
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
                <nav className="divide-y divide-gray-100 text-xs sm:text-sm font-medium">
                  <button
                    onClick={() => setActiveTab("orders")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${activeTab === "orders"
                        ? "bg-blue-50 text-[#1b7dae] font-bold border-l-4 border-[#1b7dae]"
                        : "text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    <Package className="w-4 h-4" />
                    <span>Lịch sử đơn hàng</span>
                    <span className="ml-auto bg-gray-100 text-gray-600 text-[10px] px-2 py-0.5 rounded-full font-bold">
                      {orders.length}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("crm")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${activeTab === "crm"
                        ? "bg-blue-50 text-[#1b7dae] font-bold border-l-4 border-[#1b7dae]"
                        : "text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Điểm tích lũy CRM</span>
                    <span className="ml-auto bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                      {currentPoints}đ
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("profile")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${activeTab === "profile"
                        ? "bg-blue-50 text-[#1b7dae] font-bold border-l-4 border-[#1b7dae]"
                        : "text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Thông tin cá nhân</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("addresses")}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${activeTab === "addresses"
                        ? "bg-blue-50 text-[#1b7dae] font-bold border-l-4 border-[#1b7dae]"
                        : "text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Sổ địa chỉ ({addresses.length})</span>
                  </button>

                  <Link
                    href="/order-tracking"
                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span>Tra cứu đơn trực tiếp</span>
                  </Link>

                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="w-full flex items-center gap-3 px-4 py-3 text-left text-[#1b7dae] bg-blue-50/50 hover:bg-blue-50 font-bold transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#1b7dae]" />
                      <span>Trang Quản Trị Bách Hóa</span>
                    </Link>
                  )}

                  {isAuthenticated && (
                    <button
                      onClick={logout}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  )}
                </nav>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="md:col-span-3">
              {activeTab === "orders" && (
                <div className="space-y-4">
                  <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                      <div>
                        <h2 className="text-base font-bold text-gray-900">
                          Danh Sách Đơn Hàng Tạp Hóa
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Xem tiến trình soạn hàng, đóng thùng và giao hàng siêu tốc
                        </p>
                      </div>
                      <Link
                        href="/order-tracking"
                        className="text-xs font-bold text-[#1b7dae] hover:underline flex items-center gap-1"
                      >
                        Tra cứu mã đơn <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {orders.length === 0 ? (
                      <div className="text-center py-12">
                        <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">Bạn chưa có đơn đặt hàng nào.</p>
                        <Link
                          href="/collections/all"
                          className="mt-4 inline-block px-5 py-2.5 bg-[#1b7dae] text-white font-bold text-xs rounded-xl hover:bg-[#15638c]"
                        >
                          Mua sắm hàng tạp hóa ngay
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-4 sm:p-5 rounded-2xl border border-gray-100 hover:border-blue-200 transition-all bg-white hover:shadow-md"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-gray-900 font-mono">
                                  #{ord.code}
                                </span>
                                <span className="text-gray-400">•</span>
                                <span className="text-gray-500">
                                  {new Date(ord.createdAt).toLocaleDateString("vi-VN")}
                                </span>
                                {ord.voucherCode && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono font-bold text-[10px]">
                                    {ord.voucherCode}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {getStatusBadge(ord.orderStatus)}
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${ord.paymentStatus === "paid"
                                      ? "bg-green-100 text-green-800"
                                      : ord.paymentStatus === "refunded"
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-gray-100 text-gray-700"
                                    }`}
                                >
                                  {ord.paymentStatus === "paid"
                                    ? `Đã TT (${PAYMENT_SHORT_LABELS[ord.paymentMethod] || ord.paymentMethod})`
                                    : ord.paymentStatus === "refunded"
                                      ? "Đã hoàn tiền"
                                      : `Chờ TT (${PAYMENT_SHORT_LABELS[ord.paymentMethod] || ord.paymentMethod})`}
                                </span>
                              </div>
                            </div>

                            {/* Items List */}
                            <div className="py-3 space-y-2">
                              {ord.items?.map((item, idx) => {
                                const itemSlug = item.product?.slug || item.product?.id;
                                return (
                                  <div key={idx} className="flex items-center gap-3 text-xs">
                                    <img
                                      src={item.product?.image}
                                      alt={item.product?.name}
                                      className="w-12 h-12 rounded-lg object-contain border border-gray-200 p-0.5 bg-gray-50"
                                    />
                                    <div className="flex-1 min-w-0">
                                      {itemSlug ? (
                                        <Link
                                          href={`/products/${itemSlug}`}
                                          className="font-bold text-gray-800 hover:text-[#1b7dae] truncate block"
                                        >
                                          {item.product?.name}
                                        </Link>
                                      ) : (
                                        <div className="font-bold text-gray-800 truncate">
                                          {item.product?.name}
                                        </div>
                                      )}
                                      <div className="text-gray-400 text-[11px]">
                                        {item.product?.unit ? `ĐVT: ${item.product.unit}` : ""} • SL: x{item.quantity}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {ord.orderStatus !== "cancelled" && itemSlug && (
                                        <Link
                                          href={`/products/${itemSlug}?reviewOrder=${encodeURIComponent(ord.code)}#reviews-section`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 font-bold text-[11px] transition-colors"
                                        >
                                          <Star className="w-3 h-3 fill-current" /> Đánh giá
                                        </Link>
                                      )}
                                      <div className="font-bold text-gray-900">
                                        {formatPrice((item.product?.price || 0) * item.quantity)}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Recipient info & total */}
                            <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                              <div className="text-gray-600">
                                <span className="text-gray-400">Giao đến:</span>{" "}
                                <strong>{ord.recipientInfo?.recipientName}</strong> (
                                {ord.recipientInfo?.recipientPhone}) - {ord.recipientInfo?.deliveryTimeSlot}
                              </div>
                              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
                                <div>
                                  <span className="text-gray-400">Tổng: </span>
                                  <strong className="text-sm font-black text-[#df4c00]">
                                    {formatPrice(ord.total)}
                                  </strong>
                                </div>
                                {ord.orderStatus === "pending" && (
                                  <button
                                    type="button"
                                    onClick={() => cancelOrder(ord.id)}
                                    className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl font-bold transition-all flex items-center gap-1 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" /> Hủy đơn
                                  </button>
                                )}
                                <Link
                                  href={`/order-tracking?code=${ord.code}&phone=${ord.recipientInfo?.recipientPhone}`}
                                  className="px-3.5 py-1.5 bg-blue-50 text-[#1b7dae] hover:bg-[#1b7dae] hover:text-white rounded-xl font-bold transition-all"
                                >
                                  Theo dõi tiến độ
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "crm" && (
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                    <div>
                      <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                        <Award className="w-5 h-5 text-amber-500" />
                        Điểm Tích Lũy Thành Viên CRM
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Tự động cộng 1 điểm cho mỗi 1.000₫ khi đơn hàng giao thành công
                      </p>
                    </div>
                    <div className="px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-right">
                      <div className="text-[11px] text-amber-800 font-semibold">Số dư hiện tại</div>
                      <div className="text-xl font-black text-amber-600">{currentPoints} điểm</div>
                    </div>
                  </div>

                  {/* Tier Progress Card */}
                  <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50 to-amber-50 border border-blue-100 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-900">
                        Hạng hiện tại:{" "}
                        <span className="text-[#1b7dae]">
                          {currentUser?.memberLevel || "Thành viên Mới"}
                        </span>
                      </span>
                      {nextTier ? (
                        <span className="text-gray-600">
                          Cần thêm <strong>{nextTier.min - currentPoints} điểm</strong> để lên hạng{" "}
                          <strong>{nextTier.name}</strong>
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-bold">Đã đạt hạng cao nhất!</span>
                      )}
                    </div>
                    <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-blue-100">
                      <div
                        className="h-full bg-gradient-to-r from-[#1b7dae] to-amber-500 transition-all duration-500"
                        style={{ width: `${tierProgress}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] text-gray-600 pt-1">
                      {TIERS.map((t) => (
                        <span
                          key={t.name}
                          className={`px-2 py-0.5 rounded-md border ${currentPoints >= t.min
                              ? "bg-white border-amber-300 text-amber-800 font-bold"
                              : "bg-gray-50 border-gray-200 text-gray-400"
                            }`}
                        >
                          {t.name} ({t.min}+)
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Points Transaction History */}
                  <div>
                    <h3 className="font-bold text-sm text-gray-900 mb-3">
                      Lịch Sử Giao Dịch Điểm CRM ({pointsHistory.length})
                    </h3>
                    {pointsHistory.length === 0 ? (
                      <div className="text-center py-8 bg-gray-50 rounded-2xl text-xs text-gray-500">
                        Chưa có giao dịch cộng điểm nào. Khi đơn hàng chuyển sang trạng thái &quot;Hoàn thành&quot;, điểm sẽ tự động được ghi nhận tại đây.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-gray-100 rounded-2xl">
                        <table className="w-full text-left text-xs text-gray-600">
                          <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-500 border-b border-gray-200">
                            <tr>
                              <th className="py-2.5 px-4">Thời gian</th>
                              <th className="py-2.5 px-4">Nội dung</th>
                              <th className="py-2.5 px-4 text-right">Điểm (+/-)</th>
                              <th className="py-2.5 px-4 text-right">Số dư sau GD</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {pointsHistory.map((h, idx) => (
                              <tr key={h.id || idx} className="hover:bg-gray-50/70">
                                <td className="py-2.5 px-4 text-gray-500">
                                  {new Date(h.date).toLocaleString("vi-VN")}
                                </td>
                                <td className="py-2.5 px-4 font-semibold text-gray-800">
                                  {h.reason}
                                </td>
                                <td
                                  className={`py-2.5 px-4 text-right font-black ${h.points >= 0 ? "text-emerald-600" : "text-red-600"
                                    }`}
                                >
                                  {h.points >= 0 ? `+${h.points}` : h.points}
                                </td>
                                <td className="py-2.5 px-4 text-right font-bold text-gray-900">
                                  {h.balance}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "profile" && (
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      Thông Tin Cá Nhân Khách Hàng
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Cập nhật thông tin liên hệ và tài khoản thành viên
                    </p>
                  </div>

                  {saveMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>{saveMessage}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Họ và tên *</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Email đăng nhập (Cố định)</label>
                      <input
                        type="email"
                        disabled
                        value={currentUser?.email || "khachhang@bachhoanhungoc.com"}
                        className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Số điện thoại *</label>
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">Hạng thành viên & Điểm</label>
                      <input
                        type="text"
                        disabled
                        value={`${currentUser?.memberLevel || "Thành viên Mới"} (${currentPoints} điểm)`}
                        className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-gray-700 mb-1">Địa chỉ nhận hàng mặc định</label>
                      <input
                        type="text"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingProfile}
                    onClick={async () => {
                      setIsSavingProfile(true);
                      setSaveMessage("");
                      const res = await updateProfile({
                        name: editName,
                        phone: editPhone,
                        address: editAddress,
                      });
                      setIsSavingProfile(false);
                      setSaveMessage(res.message || "Đã lưu cập nhật thành công!");
                      setTimeout(() => setSaveMessage(""), 4000);
                    }}
                    className="px-5 py-2.5 bg-[#1b7dae] text-white font-bold text-xs rounded-xl hover:bg-[#15638c] cursor-pointer disabled:opacity-50 transition-all shadow-sm"
                  >
                    {isSavingProfile ? "Đang lưu..." : "Lưu Thay Đổi Thông Tin"}
                  </button>
                </div>
              )}

              {activeTab === "addresses" && (
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <div>
                      <h2 className="text-base font-bold text-gray-900">
                        Sổ Địa Chỉ Giao Hàng Tạp Hóa
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Lưu sẵn nhiều địa chỉ giao hàng quen thuộc để đặt hàng nhanh tại bước Thanh toán
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddrForm((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm địa chỉ mới
                    </button>
                  </div>

                  {showAddrForm && (
                    <form onSubmit={handleAddAddress} className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          placeholder="Nhãn (Nhà riêng, Công ty...)"
                          value={newAddrLabel}
                          onChange={(e) => setNewAddrLabel(e.target.value)}
                          className="px-3 py-2 rounded-xl border border-gray-200 bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Tên người nhận"
                          value={newAddrRecipient}
                          onChange={(e) => setNewAddrRecipient(e.target.value)}
                          className="px-3 py-2 rounded-xl border border-gray-200 bg-white"
                        />
                        <input
                          type="tel"
                          placeholder="SĐT người nhận"
                          value={newAddrPhone}
                          onChange={(e) => setNewAddrPhone(e.target.value)}
                          className="px-3 py-2 rounded-xl border border-gray-200 bg-white"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Địa chỉ chi tiết (Số nhà, đường, phường/xã, TP...)"
                        value={newAddrDetail}
                        onChange={(e) => setNewAddrDetail(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddrForm(false)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold text-gray-600 cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[#1b7dae] text-white font-bold cursor-pointer"
                        >
                          Lưu địa chỉ
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`p-4 rounded-2xl border text-xs space-y-2 ${addr.isDefault
                            ? "border-blue-300 bg-blue-50/40"
                            : "border-gray-200 bg-white"
                          }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-bold text-[10px]">
                            {addr.label}
                          </span>
                          <strong className="text-gray-900">{addr.recipientName}</strong>
                          <span className="text-gray-400">|</span>
                          <span className="text-gray-600">{addr.phone}</span>
                          {addr.isDefault && (
                            <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1b7dae] text-white">
                              Mặc định
                            </span>
                          )}
                        </div>
                        <p className="text-gray-700">{addr.address}</p>
                        <div className="flex items-center gap-3 pt-1">
                          {!addr.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultAddress(addr)}
                              className="text-[#1b7dae] font-bold hover:underline cursor-pointer"
                            >
                              Đặt làm mặc định
                            </button>
                          )}
                          {addresses.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAddress(addr.id)}
                              className="text-red-500 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Xóa
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <Footer />
      <FloatingWidgets />
      <MobileNav isMobileMenuOpen={mobileMenuOpen} setIsMobileMenuOpen={setMobileMenuOpen} />
    </div>
  );
}
