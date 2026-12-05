"use client";

import React, { useState, useMemo } from "react";
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  BarChart3,
  Package,
  Star,
  Calendar,
  FileSpreadsheet,
  Download,
  CreditCard,
  Tag,
} from "lucide-react";
import { downloadExcelReport, downloadCsvReport } from "@/utils/excelExport";

const PAYMENT_NAMES = {
  cod: "Tiền mặt (COD)",
  vietqr: "Chuyển khoản VietQR",
  vnpay: "VNPay Sandbox",
  momo: "Ví MoMo Sandbox",
};

export function AdminAnalyticsTab({ orders }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const applyPreset = (preset) => {
    const now = new Date();
    const toStr = now.toISOString().slice(0, 10);
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
    } else if (preset === "today") {
      setDateFrom(toStr);
      setDateTo(toStr);
    } else if (preset === "7days") {
      const from = new Date();
      from.setDate(from.getDate() - 6);
      setDateFrom(from.toISOString().slice(0, 10));
      setDateTo(toStr);
    } else if (preset === "30days") {
      const from = new Date();
      from.setDate(from.getDate() - 29);
      setDateFrom(from.toISOString().slice(0, 10));
      setDateTo(toStr);
    } else if (preset === "month") {
      setDateFrom(`${toStr.slice(0, 8)}01`);
      setDateTo(toStr);
    }
  };

  // Filter orders by chosen date range
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!dateFrom && !dateTo) return true;
      const d = o.createdAt ? o.createdAt.slice(0, 10) : "";
      if (!d) return false;
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [orders, dateFrom, dateTo]);

  // Compute dynamic report metrics for FR10
  const report = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.orderStatus !== "cancelled");
    const totalRevenue = valid.reduce((s, o) => s + (o.total || 0), 0);
    const paidRevenue = valid
      .filter((o) => o.paymentStatus === "paid")
      .reduce((s, o) => s + (o.total || 0), 0);
    const totalDiscount = valid.reduce((s, o) => s + (o.discount || 0), 0);
    const averageOrderValue = valid.length > 0 ? Math.round(totalRevenue / valid.length) : 0;

    const pendingCount = filteredOrders.filter((o) => o.orderStatus === "pending").length;
    const preparingCount = filteredOrders.filter(
      (o) => o.orderStatus === "preparing" || o.orderStatus === "photo_sent"
    ).length;
    const deliveringCount = filteredOrders.filter((o) => o.orderStatus === "delivering").length;
    const completedCount = filteredOrders.filter((o) => o.orderStatus === "completed").length;
    const cancelledCount = filteredOrders.filter((o) => o.orderStatus === "cancelled").length;

    // Group revenue by date (latest up to 10 days with orders or last 7 days)
    const dateMap = new Map();
    valid.forEach((o) => {
      const key = o.createdAt ? o.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
      const cur = dateMap.get(key) || { dateKey: key, revenue: 0, ordersCount: 0 };
      cur.revenue += o.total || 0;
      cur.ordersCount += 1;
      dateMap.set(key, cur);
    });

    // If no filter & few days, also include last 7 days window
    if (!dateFrom && !dateTo) {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        if (!dateMap.has(key)) {
          dateMap.set(key, { dateKey: key, revenue: 0, ordersCount: 0 });
        }
      }
    }

    const chartData = Array.from(dateMap.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-10)
      .map((item) => {
        const [, m, day] = item.dateKey.split("-");
        return { ...item, label: `${Number(day)}/${Number(m)}` };
      });

    // Payment method stats
    const paymentStats = ["cod", "vietqr", "vnpay", "momo"].map((method) => {
      const mOrders = valid.filter((o) => o.paymentMethod === method);
      const rev = mOrders.reduce((s, o) => s + (o.total || 0), 0);
      return {
        method,
        label: PAYMENT_NAMES[method],
        count: mOrders.length,
        revenue: rev,
        percent: totalRevenue > 0 ? Math.round((rev / totalRevenue) * 100) : 0,
      };
    });

    // Top products
    const salesMap = new Map();
    valid.forEach((o) => {
      o.items?.forEach((item) => {
        if (!item.product) return;
        const prodId = item.product.id || item.product._id || item.product.name;
        const existing = salesMap.get(prodId) || {
          id: prodId,
          name: item.product.name,
          image: item.product.image,
          category: item.product.category,
          unit: item.product.unit,
          sold: 0,
          revenue: 0,
        };
        existing.sold += item.quantity || 1;
        existing.revenue += (item.quantity || 1) * (item.product.price || 0);
        salesMap.set(prodId, existing);
      });
    });

    const topSellingProducts = Array.from(salesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      totalRevenue,
      paidRevenue,
      totalDiscount,
      totalOrdersCount: filteredOrders.length,
      validOrdersCount: valid.length,
      averageOrderValue,
      pendingCount,
      preparingCount,
      deliveringCount,
      completedCount,
      cancelledCount,
      chartData,
      paymentStats,
      topSellingProducts,
    };
  }, [filteredOrders, dateFrom, dateTo]);

  const maxRevenue = Math.max(...report.chartData.map((c) => c.revenue), 100000);

  const handleExportExcel = () => {
    downloadExcelReport({ orders: filteredOrders, dateFrom, dateTo });
    setExportMessage(`Đã xuất báo cáo Excel (.xlsx) gồm ${filteredOrders.length} đơn hàng!`);
    setTimeout(() => setExportMessage(""), 4000);
  };

  const handleExportCsv = () => {
    downloadCsvReport({ orders: filteredOrders, dateFrom, dateTo });
    setExportMessage(`Đã xuất file CSV gồm ${filteredOrders.length} đơn hàng!`);
    setTimeout(() => setExportMessage(""), 4000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Date Filter & FR10 Excel Export Toolbar */}
      <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#1b7dae]" />
              Lọc Khoảng Thời Gian & Xuất Báo Cáo Excel (FR10)
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Chọn khoảng thời gian để thống kê doanh thu và tải file báo cáo Excel (.xlsx) nhiều sheet
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              XUẤT EXCEL (.XLSX)
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-600">Từ ngày:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-gray-200 font-semibold"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-600">Đến ngày:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-gray-200 font-semibold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            {[
              { id: "all", label: "Tất cả" },
              { id: "today", label: "Hôm nay" },
              { id: "7days", label: "7 ngày qua" },
              { id: "30days", label: "30 ngày" },
              { id: "month", label: "Tháng này" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-[#1b7dae] text-[#1b7dae] hover:text-white font-bold text-[11px] transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {exportMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {exportMessage}
          </div>
        )}
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-bold uppercase tracking-wider block">
              Tổng Doanh Thu (Hợp lệ)
            </span>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              {formatPrice(report.totalRevenue)}
            </div>
            <span className="text-[11px] text-gray-500 font-medium block mt-1">
              Đã thu online/hoàn thành: <strong className="text-emerald-700">{formatPrice(report.paidRevenue)}</strong>
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-bold uppercase tracking-wider block">
              Số Đơn Hàng Trong Kỳ
            </span>
            <div className="text-xl sm:text-2xl font-black text-[#1b7dae] mt-1">
              {report.totalOrdersCount} đơn
            </div>
            <span className="text-[11px] text-gray-500 font-medium block mt-1">
              {report.validOrdersCount} hợp lệ • {report.cancelledCount} đã hủy
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1b7dae] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-bold uppercase tracking-wider block">
              Giá Trị TB / Đơn
            </span>
            <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
              {formatPrice(report.averageOrderValue)}
            </div>
            <span className="text-[11px] text-gray-500 font-medium block mt-1">
              Tính trên {report.validOrdersCount} đơn không hủy
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-bold uppercase tracking-wider block">
              Tổng Giảm Giá Voucher
            </span>
            <div className="text-xl sm:text-2xl font-black text-indigo-600 mt-1">
              {formatPrice(report.totalDiscount)}
            </div>
            <span className="text-[11px] text-gray-500 font-medium block mt-1">
              {report.completedCount} đơn đã hoàn thành
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Tag className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Bar Chart + Status Breakdown + Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-gray-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#1b7dae]" />
                Biểu Đồ Doanh Thu Theo Ngày
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Hiển thị tối đa 10 ngày có doanh số gần nhất trong khoảng lọc
              </p>
            </div>
          </div>

          <div className="h-60 pt-6 flex items-end justify-between gap-2 px-2">
            {report.chartData.length === 0 ? (
              <div className="w-full text-center text-xs text-gray-400 my-auto">
                Không có dữ liệu doanh thu trong khoảng thời gian đã chọn.
              </div>
            ) : (
              report.chartData.map((col, idx) => {
                const heightPercent =
                  col.revenue > 0
                    ? Math.max(14, Math.round((col.revenue / maxRevenue) * 100))
                    : 6;
                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center gap-1.5 group h-full justify-end"
                  >
                    <div className="text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-gray-900 text-white px-1.5 py-0.5 rounded-md">
                      {formatPrice(col.revenue)} ({col.ordersCount})
                    </div>
                    <div className="w-full max-w-[38px] bg-gray-100 rounded-t-xl overflow-hidden flex flex-col justify-end h-40">
                      <div
                        className={`w-full transition-all duration-500 rounded-t-xl ${
                          col.revenue > 0
                            ? "bg-gradient-to-t from-[#1b7dae] to-[#0284c7] group-hover:from-blue-600 group-hover:to-blue-400"
                            : "bg-gray-200"
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-gray-500">{col.label}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Order Status Breakdown */}
        <div className="lg:col-span-3 bg-white p-5 rounded-3xl border border-gray-200 shadow-xs space-y-3">
          <h3 className="font-black text-sm text-gray-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-[#1b7dae]" />
            Trạng Thái Đơn Hàng
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200">
              <span className="font-bold text-amber-800">Tiếp nhận đơn</span>
              <strong className="text-amber-900 font-black">{report.pendingCount}</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50 border border-blue-200">
              <span className="font-bold text-blue-800">Đang soạn & xuất kho</span>
              <strong className="text-blue-900 font-black">{report.preparingCount}</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">
              <span className="font-bold text-indigo-800">Đang giao hàng</span>
              <strong className="text-indigo-900 font-black">{report.deliveringCount}</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="font-bold text-emerald-800">Giao thành công</span>
              <strong className="text-emerald-900 font-black">{report.completedCount}</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-red-50 border border-red-200">
              <span className="font-bold text-red-700">Đã hủy đơn</span>
              <strong className="text-red-800 font-black">{report.cancelledCount}</strong>
            </div>
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="lg:col-span-3 bg-white p-5 rounded-3xl border border-gray-200 shadow-xs space-y-3">
          <h3 className="font-black text-sm text-gray-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#1b7dae]" />
            Theo Phương Thức TT
          </h3>

          <div className="space-y-3 text-xs">
            {report.paymentStats.map((pm) => (
              <div key={pm.method} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-800">{pm.label}</span>
                  <span className="text-[11px] font-semibold text-gray-500">
                    {pm.count} đơn ({pm.percent}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1b7dae]"
                    style={{ width: `${pm.percent}%` }}
                  />
                </div>
                <div className="text-[11px] font-bold text-[#df4c00] text-right">
                  {formatPrice(pm.revenue)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Selling Products Table */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
            Top Mặt Hàng Tạp Hóa Bán Chạy Nhất Trong Kỳ
          </h3>
          <p className="text-xs text-gray-500">
            Mặt hàng có sản lượng tiêu thụ và doanh thu cao nhất theo bộ lọc hiện tại
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Tên Mặt Hàng</th>
                <th className="py-3 px-4">Ngành Hàng</th>
                <th className="py-3 px-4 text-center">Đơn Vị Tính</th>
                <th className="py-3 px-4 text-center">Số Lượng Đã Bán</th>
                <th className="py-3 px-4 text-right">Tổng Doanh Thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {report.topSellingProducts.map((item, idx) => (
                <tr key={idx} className="hover:bg-gray-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-10 h-10 object-contain rounded-xl border border-gray-200 p-0.5 bg-gray-50 shrink-0"
                      />
                      <span className="font-bold text-gray-900">{item.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1b7dae] font-semibold text-[11px]">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-medium text-gray-600">
                    {item.unit || "Gói"}
                  </td>
                  <td className="py-3 px-4 text-center font-black text-gray-900 text-sm">
                    {item.sold}
                  </td>
                  <td className="py-3 px-4 text-right font-black text-[#df4c00] text-sm">
                    {formatPrice(item.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
