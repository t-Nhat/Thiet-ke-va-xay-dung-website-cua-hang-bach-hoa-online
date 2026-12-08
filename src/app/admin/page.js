"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { logout } from "@/app/account/actions";
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Search,
  X,
  RefreshCw,
  BarChart3,
  AlertTriangle,
  ExternalLink,
  Box,
  Ticket,
  Users,
} from "lucide-react";
import { useProducts } from "@/context/ProductContext";
import { useOrders } from "@/context/OrderContext";
import { useAuth } from "@/context/AuthContext";
import { useVouchers } from "@/context/VoucherContext";
import { GROCERY_CATEGORIES, GROCERY_UNITS } from "@/data/groceryData";
import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import { AdminVouchersTab } from "@/components/admin/AdminVouchersTab";
import { AdminAnalyticsTab } from "@/components/admin/AdminAnalyticsTab";
import { AdminCustomersTab } from "@/components/admin/AdminCustomersTab";

const PRESET_GROCERY_IMAGES = [
  {
    label: "Mì Hảo Hảo Tôm Chua Cay",
    url: "https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653",
  },
  {
    label: "Dầu Ăn Simply 1L",
    url: "/images/products/dau-an-simply-1l.jpg",
  },
  {
    label: "Gạo Thơm ST25 A An 5Kg",
    url: "https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo-aan.png?v=1668670831913",
  },
  {
    label: "Sữa Lúa Mạch Milo 400g",
    url: "/images/products/milo-activego-400g.jpg",
  },
  {
    label: "Nước Mắm Nam Ngư 900ml",
    url: "/images/products/nuoc-mam-nam-ngu-900ml.jpg",
  },
  {
    label: "Mì Ly Modern Lẩu Thái 67g",
    url: "https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-modern-lau-thai-tom-ly-65g-202207051319061550-1667873309508.jpg?v=1667873516173",
  },
];

export default function AdminPage() {
  const { products, addProduct, updateProduct, deleteProduct, resetProducts } = useProducts();
  const { orders, updateOrderStatus, cancelOrder, resetOrders } = useOrders();
  const { vouchers } = useVouchers();
  const { currentUser, usersList } = useAuth();

  const [activeTab, setActiveTab] = useState("products");

  // Filter & Search states for products
  const [productSearch, setProductSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modal States: Add / Edit Product
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Form states for Add/Edit
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Mì, cháo, phở, bún ăn liền");
  const [formUnit, setFormUnit] = useState("Gói");
  const [formBrand, setFormBrand] = useState("Acecook");
  const [formOrigin, setFormOrigin] = useState("Việt Nam");
  const [formPrice, setFormPrice] = useState(5000);
  const [formOriginalPrice, setFormOriginalPrice] = useState(6000);
  const [formStock, setFormStock] = useState(100);
  const [formImage, setFormImage] = useState(PRESET_GROCERY_IMAGES[0].url);
  const [formDescription, setFormDescription] = useState("");

  // Delete confirmation modal state
  const [deletingId, setDeletingId] = useState(null);

  // Database Connection & Seed State
  const [dbStatus, setDbStatus] = useState({
    checking: true,
    connected: false,
    message: "Đang kiểm tra kết nối...",
  });
  const [seeding, setSeeding] = useState(false);

  React.useEffect(() => {
    checkDbHealth();
  }, []);

  const checkDbHealth = async () => {
    try {
      setDbStatus((prev) => ({ ...prev, checking: true }));
      const res = await fetch("/api/health");
      const json = await res.json();
      if (res.ok && json.readyState === 1) {
        setDbStatus({ checking: false, connected: true, message: "PostgreSQL: Đã kết nối" });
      } else {
        setDbStatus({
          checking: false,
          connected: false,
          message: json.hint || json.message || "Chưa kết nối",
        });
      }
    } catch (e) {
      setDbStatus({ checking: false, connected: false, message: "Chưa kết nối CSDL" });
    }
  };

  const handleSeedDatabase = async () => {
    try {
      setSeeding(true);
      const res = await fetch("/api/seed", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.success) {
        alert("Nạp dữ liệu sản phẩm & đơn hàng vào PostgreSQL thành công!");
        window.location.reload();
      } else {
        alert("Thông báo: " + (json.error || json.message || "Vui lòng kiểm tra lại cấu hình kết nối PostgreSQL."));
      }
    } catch (e) {
      alert("Lỗi kết nối: " + e.message);
    } finally {
      setSeeding(false);
    }
  };

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p) + "₫";

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        productSearch.trim() === "" ||
        p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
        (p.brand && p.brand.toLowerCase().includes(productSearch.toLowerCase()));
      const matchCat = categoryFilter === "all" || p.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [products, productSearch, categoryFilter]);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormName("");
    setFormCategory("Mì, cháo, phở, bún ăn liền");
    setFormUnit("Gói");
    setFormBrand("Acecook");
    setFormOrigin("Việt Nam");
    setFormPrice(5000);
    setFormOriginalPrice(6000);
    setFormStock(150);
    setFormImage(PRESET_GROCERY_IMAGES[0].url);
    setFormDescription("Sản phẩm tạp hóa chính hãng, chất lượng cao, hạn sử dụng date mới 100%.");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormUnit(p.unit || "Gói");
    setFormBrand(p.brand || "Việt Nam");
    setFormOrigin(p.origin || "Việt Nam");
    setFormPrice(p.price);
    setFormOriginalPrice(p.originalPrice || Math.round(p.price * 1.1));
    setFormStock(p.stock);
    setFormImage(p.image);
    setFormDescription(p.description || "");
    setIsModalOpen(true);
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const discountPct =
      formOriginalPrice > formPrice
        ? Math.round(((formOriginalPrice - formPrice) / formOriginalPrice) * 100)
        : 0;

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: formName.trim(),
        category: formCategory,
        unit: formUnit,
        brand: formBrand.trim(),
        origin: formOrigin.trim(),
        price: Number(formPrice),
        originalPrice: Number(formOriginalPrice),
        discountPercent: discountPct,
        stock: Number(formStock),
        image: formImage,
        description: formDescription,
      });
    } else {
      addProduct({
        name: formName.trim(),
        category: formCategory,
        unit: formUnit,
        brand: formBrand.trim(),
        origin: formOrigin.trim(),
        price: Number(formPrice),
        originalPrice: Number(formOriginalPrice),
        discountPercent: discountPct,
        stock: Number(formStock),
        image: formImage,
        description: formDescription,
        isBestSeller: false,
        isFlashSale: false,
      });
    }

    setIsModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (deletingId) {
      deleteProduct(deletingId);
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-[#0f172a] font-sans antialiased">
      {/* Admin Top Navigation Bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#1b7dae] to-[#0284c7] text-white flex items-center justify-center font-black text-xl shadow-md">
              🛒
            </div>
            <div>
              <span className="block font-black text-base text-gray-900 leading-tight">
                QUẢN TRỊ CỬA HÀNG BÁCH HÓA ONLINE
              </span>
              <span className="text-[11px] text-gray-500 font-medium">
                Quản lý Sản phẩm, Đơn hàng, Voucher, Thống kê Excel & CRM
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                dbStatus.connected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
              title={dbStatus.message}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dbStatus.connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                }`}
              ></span>
              <span>{dbStatus.connected ? "PostgreSQL: Đã kết nối" : "Chế độ LocalStorage"}</span>
            </div>

            <button
              type="button"
              onClick={handleSeedDatabase}
              disabled={seeding}
              className="px-3 py-1.5 bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white border border-blue-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Đồng bộ nạp dữ liệu mẫu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${seeding ? "animate-spin" : ""}`} />
              <span>{seeding ? "Đang nạp..." : "Đồng bộ"}</span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5">
              <Link
                href="/admin/products"
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1b7dae] text-xs font-bold transition-colors"
              >
                Trang Sản phẩm
              </Link>
              <Link
                href="/admin/orders"
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1b7dae] text-xs font-bold transition-colors"
              >
                Trang Đơn hàng
              </Link>
              <Link
                href="/admin/vouchers"
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1b7dae] text-xs font-bold transition-colors"
              >
                Trang Voucher
              </Link>
            </div>

            <Link
              href="/"
              target="_blank"
              className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Xem Cửa Hàng
            </Link>
            <form action={logout}>
              <button type="submit" className="rounded-xl px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">
                Đăng xuất
              </button>
            </form>
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-gray-200 text-xs text-gray-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>
                Admin: <strong>{currentUser?.name || "Quản trị viên"}</strong>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Admin Container */}
      <main className="max-w-[1400px] mx-auto px-4 py-6 space-y-6">
        {/* 5 Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-white p-1.5 rounded-2xl border border-gray-200 shadow-2xs max-w-4xl">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "products"
                ? "bg-[#1b7dae] text-white shadow-md"
                : "text-gray-600 hover:text-black hover:bg-gray-100"
            }`}
          >
            <Box className="w-4 h-4 shrink-0" />
            <span>Sản Phẩm ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "orders"
                ? "bg-[#1b7dae] text-white shadow-md"
                : "text-gray-600 hover:text-black hover:bg-gray-100"
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            <span>Đơn Hàng ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("vouchers")}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "vouchers"
                ? "bg-[#1b7dae] text-white shadow-md"
                : "text-gray-600 hover:text-black hover:bg-gray-100"
            }`}
          >
            <Ticket className="w-4 h-4 shrink-0" />
            <span>Voucher ({vouchers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "analytics"
                ? "bg-[#1b7dae] text-white shadow-md"
                : "text-gray-600 hover:text-black hover:bg-gray-100"
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Thống Kê & Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "customers"
                ? "bg-[#1b7dae] text-white shadow-md"
                : "text-gray-600 hover:text-black hover:bg-gray-100"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Khách CRM ({usersList.length})</span>
          </button>
        </div>

        {/* TAB 1: PRODUCTS */}
        {activeTab === "products" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-1 flex-col sm:flex-row items-center gap-3">
                <div className="relative w-full sm:w-80">
                  <input
                    type="text"
                    placeholder="Tìm mặt hàng theo tên hoặc thương hiệu..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                  />
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full sm:w-auto p-2 text-xs rounded-xl border border-gray-200 bg-gray-50 font-medium cursor-pointer"
                >
                  <option value="all">Tất cả ngành hàng</option>
                  {GROCERY_CATEGORIES.slice(1).map((cat, idx) => (
                    <option key={idx} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetProducts}
                  className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Khôi phục gốc
                </button>

                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="px-4 py-2.5 bg-[#1b7dae] hover:bg-[#15638c] text-white text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  THÊM SẢN PHẨM MỚI
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-black text-sm text-gray-900">
                  Danh Sách Hàng Tạp Hóa Đang Bán ({filteredProducts.length} mặt hàng)
                </h3>
                <span className="text-xs text-gray-500">
                  Dữ liệu được tự động đồng bộ tồn kho khi có đơn hàng mới
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600">
                  <thead className="bg-gray-50/70 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="py-3 px-4">Ảnh & Tên Mặt Hàng</th>
                      <th className="py-3 px-4">Ngành Hàng</th>
                      <th className="py-3 px-4 text-center">ĐVT</th>
                      <th className="py-3 px-4 text-right">Giá Bán</th>
                      <th className="py-3 px-4 text-right">Giá Gốc</th>
                      <th className="py-3 px-4 text-center">Tồn Kho</th>
                      <th className="py-3 px-4 text-center">Đã Bán</th>
                      <th className="py-3 px-4 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image}
                              alt={p.name}
                              className="w-12 h-12 rounded-xl object-contain border border-gray-200 p-0.5 bg-gray-50 shrink-0"
                            />
                            <div>
                              <div className="font-bold text-gray-900 line-clamp-1 max-w-xs">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-gray-400">
                                {p.brand ? `Thương hiệu: ${p.brand}` : "Cửa Hàng Bách Hóa Online"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#1b7dae] font-bold text-[11px]">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-gray-700">
                          {p.unit || "Gói"}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-[#df4c00]">
                          {formatPrice(p.price)}
                        </td>
                        <td className="py-3 px-4 text-right text-gray-400 line-through">
                          {p.originalPrice ? formatPrice(p.originalPrice) : "-"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                              p.stock > 20
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-600"
                            }`}
                          >
                            {p.stock}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-gray-800">
                          {p.soldCount || 0}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              className="p-1.5 rounded-lg bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-[#1b7dae] transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(p.id)}
                              className="p-1.5 rounded-lg bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS */}
        {activeTab === "orders" && (
          <AdminOrdersTab
            orders={orders}
            updateOrderStatus={updateOrderStatus}
            cancelOrder={cancelOrder}
            resetOrders={resetOrders}
          />
        )}

        {/* TAB 3: VOUCHERS */}
        {activeTab === "vouchers" && <AdminVouchersTab />}

        {/* TAB 4: ANALYTICS & EXCEL */}
        {activeTab === "analytics" && <AdminAnalyticsTab orders={orders} />}

        {/* TAB 5: CUSTOMERS & CRM */}
        {activeTab === "customers" && <AdminCustomersTab orders={orders} />}
      </main>

      {/* MODAL: ADD / EDIT PRODUCT */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Box className="w-5 h-5 text-[#1b7dae]" />
                {editingProduct ? "Chỉnh Sửa Mặt Hàng Tạp Hóa" : "Thêm Mặt Hàng Tạp Hóa Mới"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Tên sản phẩm tạp hóa *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Mì Hảo Hảo tôm chua cay gói 75g"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Ngành hàng</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold cursor-pointer"
                  >
                    {GROCERY_CATEGORIES.slice(1).map((cat, i) => (
                      <option key={i} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Đơn vị tính</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold cursor-pointer"
                  >
                    {GROCERY_UNITS.map((u, i) => (
                      <option key={i} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Thương hiệu</label>
                  <input
                    type="text"
                    placeholder="Acecook, Masan, Simply..."
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Giá bán (VND) *</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    step={500}
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae] font-bold text-[#df4c00]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Giá gốc (VND)</label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={formOriginalPrice}
                    onChange={(e) => setFormOriginalPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Số lượng tồn kho *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Đường dẫn hình ảnh (URL)
                </label>
                <input
                  type="url"
                  required
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] text-gray-400 self-center">Chọn nhanh ảnh mẫu:</span>
                  {PRESET_GROCERY_IMAGES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFormImage(preset.url)}
                      className={`text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        formImage === preset.url
                          ? "bg-[#1b7dae] text-white border-[#1b7dae]"
                          : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Mô tả sản phẩm</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Mô tả công dụng, thành phần, hạn sử dụng..."
                  className="w-full p-3 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold transition-colors shadow-md cursor-pointer"
                >
                  {editingProduct ? "Lưu Thay Đổi" : "Thêm Mặt Hàng"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM DELETE */}
      {deletingId && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="font-black text-base text-gray-900">Xác Nhận Xóa Sản Phẩm Này?</h3>
            <p className="text-xs text-gray-500">
              Sản phẩm sẽ bị xóa khỏi danh mục bán lẻ của Cửa Hàng Bách Hóa Online.
            </p>
            <div className="flex gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
              >
                Đồng ý xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
