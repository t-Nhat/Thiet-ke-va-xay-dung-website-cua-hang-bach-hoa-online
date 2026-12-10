"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  Eye,
  XCircle,
  X,
  Truck,
  CreditCard,
  Tag,
  Sparkles,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import { downloadExcelReport } from "@/utils/excelExport";

const ORDER_STATUS_CONFIG = {
  pending: { label: "Tiếp nhận", cls: "bg-amber-100 text-amber-800" },
  preparing: { label: "Đang soạn hàng", cls: "bg-blue-100 text-[#1b7dae]" },
  photo_sent: { label: "Đã xuất kho", cls: "bg-indigo-100 text-indigo-800" },
  delivering: { label: "Đang giao", cls: "bg-sky-100 text-sky-800" },
  completed: { label: "Hoàn thành", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Đã hủy", cls: "bg-red-100 text-red-700" },
};

const PAYMENT_METHOD_CONFIG = {
  cod: { label: "COD", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  vietqr: { label: "VietQR", cls: "bg-blue-50 text-[#1b7dae] border-blue-200" },
  vnpay: { label: "VNPay", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  momo: { label: "MoMo", cls: "bg-pink-50 text-pink-700 border-pink-200" },
};

export function AdminOrdersTab({ orders, updateOrderStatus, cancelOrder}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusError, setStatusError] = useState("");

  const handleStatusChange = async (orderId, status) => {
    setStatusError("");
    setUpdatingId(orderId);

    try {
      await updateOrderStatus(orderId, status);
    } catch (error) {
      setStatusError(
        error instanceof TypeError
          ? "Mất kết nối. Hãy tải lại danh sách để kiểm tra trạng thái đơn."
          : error.message || "Không thể cập nhật trạng thái đơn hàng."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        ord.code?.toLowerCase().includes(q) ||
        ord.recipientInfo?.recipientName?.toLowerCase().includes(q) ||
        ord.recipientInfo?.recipientPhone?.toLowerCase().includes(q) ||
        ord.voucherCode?.toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || ord.orderStatus === statusFilter;
      const matchPayment = paymentFilter === "all" || ord.paymentMethod === paymentFilter;
      return matchSearch && matchStatus && matchPayment;
    });
  }, [orders, searchQuery, statusFilter, paymentFilter]);

  const handleConfirmCancel = async () => {
    if (!cancellingId) return;
    await cancelOrder(cancellingId);
    setCancellingId(null);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {statusError && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {statusError}
        </p>
      )}

    <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div>
            <h3 className="font-black text-base text-gray-900">
              Danh Sách Đơn Đặt Hàng Tạp Hóa ({filteredOrders.length} / {orders.length} đơn)
            </h3>
            <p className="text-xs text-gray-500">
              Cập nhật tiến trình thực tế (hoàn thành tự động cộng điểm CRM) hoặc hủy đơn chưa xử lý
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadExcelReport({ orders: filteredOrders })}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Xuất Excel ({filteredOrders.length} đơn)
            </button>
            
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-col sm:flex-row items-center gap-3 text-xs">
          <div className="relative flex-1 w-full">
            <input
              type="text"
              placeholder="Tìm theo mã đơn (TAPHOA-...), tên khách, SĐT, mã voucher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-semibold cursor-pointer"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="pending">Tiếp nhận đơn</option>
            <option value="preparing">Đang soạn hàng</option>
            <option value="photo_sent">Đã xuất kho</option>
            <option value="delivering">Đang giao hàng</option>
            <option value="completed">Hoàn thành</option>
            <option value="cancelled">Đã hủy</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-semibold cursor-pointer"
          >
            <option value="all">Tất cả thanh toán</option>
            <option value="cod">Tiền mặt (COD)</option>
            <option value="vietqr">VietQR</option>
            <option value="vnpay">VNPay Sandbox</option>
            <option value="momo">MoMo Sandbox</option>
          </select>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-3 px-3">Mã Đơn</th>
                <th className="py-3 px-3">Khách Hàng & SĐT</th>
                <th className="py-3 px-3">Voucher</th>
                <th className="py-3 px-3 text-right">Tổng Tiền</th>
                <th className="py-3 px-3 text-center">Thanh Toán</th>
                <th className="py-3 px-3 text-center">Trạng Thái</th>
                <th className="py-3 px-3 text-right">Cập Nhật & Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    Không tìm thấy đơn hàng nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const statusCfg = ORDER_STATUS_CONFIG[ord.orderStatus] || {
                    label: ord.orderStatus,
                    cls: "bg-gray-100 text-gray-700",
                  };
                  const payCfg = PAYMENT_METHOD_CONFIG[ord.paymentMethod] || {
                    label: ord.paymentMethod,
                    cls: "bg-gray-50 text-gray-700 border-gray-200",
                  };

                  return (
                    <tr key={ord.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <Link
                          href={`/order-tracking?code=${ord.code}`}
                          className="font-mono font-bold text-[#1b7dae] hover:underline block"
                        >
                          #{ord.code}
                        </Link>
                        <span className="text-[10px] text-gray-400">
                          {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString("vi-VN") : ""}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-gray-900">
                          {ord.recipientInfo?.recipientName}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {ord.recipientInfo?.recipientPhone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {ord.voucherCode ? (
                          <div>
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono font-bold text-[10px] border border-emerald-200">
                              {ord.voucherCode}
                            </span>
                            {ord.discount > 0 && (
                              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                                -{formatPrice(ord.discount)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-[#df4c00]">
                        {formatPrice(ord.total)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${payCfg.cls}`}
                        >
                          {payCfg.label}
                        </span>
                        <div
                          className={`text-[10px] font-semibold mt-0.5 ${
                            ord.paymentStatus === "paid"
                              ? "text-emerald-600"
                              : ord.paymentStatus === "refunded"
                              ? "text-purple-600"
                              : "text-amber-600"
                          }`}
                        >
                          {ord.paymentStatus === "paid"
                            ? "Đã TT"
                            : ord.paymentStatus === "refunded"
                            ? "Đã hoàn tiền"
                            : "Chờ TT"}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusCfg.cls}`}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <select
                            disabled={updatingId !== null || ord.orderStatus === "cancelled"}
                            value={ord.orderStatus}
                            onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                            className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-white font-semibold text-gray-700 cursor-pointer focus:outline-hidden focus:border-[#1b7dae] disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <option value="pending">Tiếp nhận</option>
                            <option value="preparing">Đang soạn hàng</option>
                            <option value="photo_sent">Đã xuất kho</option>
                            <option value="delivering">Đang giao</option>
                            <option value="completed">Hoàn thành</option>
                            {ord.orderStatus === "cancelled" && <option value="cancelled">Đã hủy</option>}
                          </select>

                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            className="p-1.5 rounded-lg bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-[#1b7dae] cursor-pointer"
                            title="Xem chi tiết đơn hàng"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {ord.orderStatus === "pending" && (
                            <button
                              type="button"
                              onClick={() => setCancellingId(ord.id)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white cursor-pointer transition-colors"
                              title="Hủy đơn hàng"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-black text-lg text-gray-900 font-mono">
                  Chi Tiết Đơn #{selectedOrder.code}
                </h3>
                <p className="text-gray-500">
                  Đặt lúc: {new Date(selectedOrder.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-1.5">
                <div className="font-bold text-gray-900 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#1b7dae]" /> Thông tin nhận hàng
                </div>
                <div>Khách: <strong>{selectedOrder.recipientInfo?.recipientName}</strong></div>
                <div>SĐT: <strong className="font-mono">{selectedOrder.recipientInfo?.recipientPhone}</strong></div>
                <div>Email: <span>{selectedOrder.recipientInfo?.senderEmail || "-"}</span></div>
                <div>Địa chỉ: <span>{selectedOrder.recipientInfo?.recipientAddress}, {selectedOrder.recipientInfo?.recipientCity}</span></div>
                <div>Giờ giao: <strong>{selectedOrder.recipientInfo?.deliveryTimeSlot} ({selectedOrder.recipientInfo?.deliveryDate})</strong></div>
                {selectedOrder.recipientInfo?.note && (
                  <div className="text-amber-700 italic">Ghi chú: &quot;{selectedOrder.recipientInfo.note}&quot;</div>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1.5">
                <div className="font-bold text-gray-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#1b7dae]" /> Thông tin thanh toán
                </div>
                <div>Phương thức: <strong className="uppercase">{selectedOrder.paymentMethod}</strong></div>
                <div>Trạng thái TT: <strong>{selectedOrder.paymentStatus}</strong></div>
                {selectedOrder.paymentTransactionId && (
                  <div>Mã GD cổng TT: <strong className="font-mono text-[#1b7dae]">{selectedOrder.paymentTransactionId}</strong></div>
                )}
                {selectedOrder.paymentPaidAt && (
                  <div>Thời gian TT: <span>{new Date(selectedOrder.paymentPaidAt).toLocaleString("vi-VN")}</span></div>
                )}
                {selectedOrder.paymentResponseMessage && (
                  <div className="text-emerald-700 font-medium">{selectedOrder.paymentResponseMessage}</div>
                )}
                {selectedOrder.voucherCode && (
                  <div className="flex items-center gap-1 text-emerald-700 font-bold">
                    <Tag className="w-3.5 h-3.5" /> Voucher: {selectedOrder.voucherCode} (-{formatPrice(selectedOrder.discount)})
                  </div>
                )}
                {selectedOrder.orderStatus === "completed" && (
                  <div className="flex items-center gap-1 text-amber-700 font-bold">
                    <Sparkles className="w-3.5 h-3.5" /> Điểm CRM: +{selectedOrder.pointsEarned || Math.floor((selectedOrder.total || 0) / 1000)} điểm
                  </div>
                )}
              </div>
            </div>

            <div className="border border-gray-200 rounded-2xl overflow-hidden">
              <div className="bg-gray-50 px-4 py-2 font-bold text-gray-700 border-b border-gray-200">
                Sản phẩm ({selectedOrder.items?.length || 0})
              </div>
              <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                {selectedOrder.items?.map((it, idx) => (
                  <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={it.product?.image} alt={it.product?.name} className="w-9 h-9 rounded-lg object-contain border border-gray-100" />
                      <div className="truncate font-semibold text-gray-800">{it.product?.name}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-gray-500 mr-3">x{it.quantity}</span>
                      <strong className="text-gray-900">{formatPrice((it.product?.price || 0) * it.quantity)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <div className="text-sm font-black text-gray-900">
                Tổng thanh toán: <span className="text-[#df4c00]">{formatPrice(selectedOrder.total)}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 font-bold text-gray-700 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirm Modal */}
      {cancellingId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <XCircle className="w-7 h-7" />
            </div>
            <h3 className="font-black text-base text-gray-900">Xác Nhận Hủy Đơn Hàng?</h3>
            <p className="text-xs text-gray-500">
              Đơn hàng sẽ chuyển sang trạng thái Đã hủy và hệ thống sẽ tự động cộng trả lại số lượng tồn kho sản phẩm.
            </p>
            <div className="flex gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => setCancellingId(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 font-bold text-xs text-gray-700 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-xs text-white cursor-pointer"
              >
                Đồng ý hủy đơn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
