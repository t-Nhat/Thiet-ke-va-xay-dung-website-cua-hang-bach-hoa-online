"use client";

import React, { useState, useMemo } from "react";
import {
  Tag,
  Plus,
  Edit2,
  Trash2,
  Search,
  X,
  RefreshCw,
  AlertTriangle,
  Ticket,
  CheckCircle2,
  PauseCircle,
} from "lucide-react";
import { useVouchers } from "@/context/VoucherContext";

export function AdminVouchersTab() {
  const {
    vouchers,
    addVoucher,
    updateVoucher,
    deleteVoucher,
    toggleVoucherActive,
    resetVouchers,
  } = useVouchers();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Form states
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("percent");
  const [value, setValue] = useState(10);
  const [maxDiscount, setMaxDiscount] = useState(50000);
  const [minOrder, setMinOrder] = useState(100000);
  const [usageLimit, setUsageLimit] = useState(100);
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const stats = useMemo(() => {
    const active = vouchers.filter((v) => v.isActive && v.usedCount < v.usageLimit).length;
    const totalUsed = vouchers.reduce((s, v) => s + (v.usedCount || 0), 0);
    const exhaustedOrPaused = vouchers.length - active;
    return { total: vouchers.length, active, totalUsed, exhaustedOrPaused };
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q || v.code.toLowerCase().includes(q) || v.name.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "active"
          ? v.isActive && v.usedCount < v.usageLimit
          : !v.isActive || v.usedCount >= v.usageLimit;
      return matchSearch && matchStatus;
    });
  }, [vouchers, search, statusFilter]);

  const openAddModal = () => {
    setEditingVoucher(null);
    setFormError("");
    setCode("");
    setName("");
    setType("percent");
    setValue(10);
    setMaxDiscount(50000);
    setMinOrder(100000);
    setUsageLimit(100);
    setStartDate("2026-01-01");
    setEndDate("2026-12-31");
    setIsActive(true);
    setDescription("");
    setIsModalOpen(true);
  };

  const openEditModal = (v) => {
    setEditingVoucher(v);
    setFormError("");
    setCode(v.code);
    setName(v.name);
    setType(v.type);
    setValue(v.value);
    setMaxDiscount(v.maxDiscount || 0);
    setMinOrder(v.minOrder || 0);
    setUsageLimit(v.usageLimit || 100);
    setStartDate(v.startDate);
    setEndDate(v.endDate);
    setIsActive(v.isActive);
    setDescription(v.description || "");
    setIsModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    setFormError("");
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode || !name.trim()) {
      setFormError("Vui lòng nhập đầy đủ mã voucher và tên chương trình.");
      return;
    }

    const duplicate = vouchers.find(
      (v) => v.code === cleanCode && (!editingVoucher || v.id !== editingVoucher.id)
    );
    if (duplicate) {
      setFormError(`Mã voucher "${cleanCode}" đã tồn tại. Vui lòng chọn mã khác.`);
      return;
    }

    const payload = {
      code: cleanCode,
      name: name.trim(),
      type,
      value: type === "freeship" ? 0 : Number(value),
      maxDiscount: Number(maxDiscount),
      minOrder: Number(minOrder),
      usageLimit: Number(usageLimit),
      startDate,
      endDate,
      isActive,
      description: description.trim(),
    };

    if (editingVoucher) {
      updateVoucher(editingVoucher.id, payload);
    } else {
      addVoucher(payload);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase">Tổng số Voucher</span>
            <div className="text-2xl font-black text-gray-900 mt-0.5">{stats.total}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1b7dae] flex items-center justify-center">
            <Ticket className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase">Đang hoạt động</span>
            <div className="text-2xl font-black text-emerald-600 mt-0.5">{stats.active}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase">Tổng lượt đã dùng</span>
            <div className="text-2xl font-black text-[#1b7dae] mt-0.5">{stats.totalUsed}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#1b7dae] flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase">Tạm khóa / Hết lượt</span>
            <div className="text-2xl font-black text-amber-600 mt-0.5">{stats.exhaustedOrPaused}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <PauseCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-center gap-3 text-xs">
          <div className="relative w-full sm:w-80">
            <input
              type="text"
              placeholder="Tìm mã voucher hoặc tên ưu đãi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
            <option value="active">Đang hoạt động</option>
            <option value="inactive">Tạm khóa / Hết lượt</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetVouchers}
            className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Khôi phục mẫu
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 bg-[#1b7dae] hover:bg-[#15638c] text-white text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            THÊM VOUCHER MỚI
          </button>
        </div>
      </div>

      {/* Voucher Table */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Mã Voucher</th>
                <th className="py-3 px-4">Tên & Mô Tả</th>
                <th className="py-3 px-4">Loại & Mức Giảm</th>
                <th className="py-3 px-4 text-right">Đơn Tối Thiểu</th>
                <th className="py-3 px-4 text-center">Lượt Dùng</th>
                <th className="py-3 px-4 text-center">Hiệu Lực</th>
                <th className="py-3 px-4 text-center">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredVouchers.map((v) => {
                const usagePct = Math.min(
                  100,
                  Math.round(((v.usedCount || 0) / Math.max(1, v.usageLimit)) * 100)
                );
                return (
                  <tr key={v.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1b7dae] border border-blue-200 font-mono font-black text-xs">
                        {v.code}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-gray-900">{v.name}</div>
                      <div className="text-[11px] text-gray-400 line-clamp-1">{v.description}</div>
                    </td>
                    <td className="py-3 px-4">
                      {v.type === "percent" ? (
                        <div>
                          <span className="font-black text-[#df4c00]">Giảm {v.value}%</span>
                          <div className="text-[10px] text-gray-500">
                            Tối đa {formatPrice(v.maxDiscount)}
                          </div>
                        </div>
                      ) : v.type === "fixed" ? (
                        <span className="font-black text-[#df4c00]">Giảm {formatPrice(v.value)}</span>
                      ) : (
                        <span className="font-black text-emerald-600">Miễn phí vận chuyển</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-gray-800">
                      {v.minOrder > 0 ? formatPrice(v.minOrder) : "0₫"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-center font-bold text-gray-800 mb-1">
                        {v.usedCount} / {v.usageLimit}
                      </div>
                      <div className="w-24 mx-auto h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            usagePct >= 90 ? "bg-red-500" : "bg-[#1b7dae]"
                          }`}
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center text-[11px]">
                      <div>{v.startDate}</div>
                      <div className="text-gray-400">đến {v.endDate}</div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleVoucherActive(v.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          v.isActive
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-gray-200 text-gray-600 hover:bg-gray-300"
                        }`}
                      >
                        {v.isActive ? "Đang bật" : "Đã khóa"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="p-1.5 rounded-lg bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-[#1b7dae] cursor-pointer"
                          title="Chỉnh sửa voucher"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(v.id)}
                          className="p-1.5 rounded-lg bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 cursor-pointer"
                          title="Xóa voucher"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Voucher Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#1b7dae]" />
                {editingVoucher ? "Chỉnh Sửa Mã Giảm Giá" : "Tạo Mã Giảm Giá Mới"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Mã Voucher *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: BACHHOA20"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 font-mono font-bold uppercase focus:outline-hidden focus:border-[#1b7dae]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Tên chương trình *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Giảm 20% cuối tuần"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Loại ưu đãi</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                  >
                    <option value="percent">Giảm theo %</option>
                    <option value="fixed">Giảm tiền cố định</option>
                    <option value="freeship">Miễn phí vận chuyển</option>
                  </select>
                </div>

                {type !== "freeship" && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      {type === "percent" ? "Giá trị (%)" : "Số tiền giảm (VND)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={value}
                      onChange={(e) => setValue(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 font-bold text-[#df4c00]"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Giảm tối đa (VND)</label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Đơn hàng tối thiểu (VND)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={minOrder}
                    onChange={(e) => setMinOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Giới hạn lượt dùng</label>
                  <input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Ngày bắt đầu</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Ngày kết thúc</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Mô tả điều kiện</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả chi tiết điều kiện áp dụng..."
                  className="w-full p-3 rounded-xl border border-gray-200"
                />
              </div>

              <label className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#1b7dae]"
                />
                Kích hoạt voucher ngay khi lưu
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 font-bold text-gray-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1b7dae] hover:bg-[#15638c] text-white font-bold shadow-md cursor-pointer"
                >
                  {editingVoucher ? "Lưu Thay Đổi" : "Tạo Voucher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="font-black text-base text-gray-900">Xóa Mã Giảm Giá Này?</h3>
            <p className="text-xs text-gray-500">
              Khách hàng sẽ không thể áp dụng mã giảm giá này tại giỏ hàng nữa.
            </p>
            <div className="flex gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 font-bold text-xs text-gray-700 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteVoucher(deletingId);
                  setDeletingId(null);
                }}
                className="px-5 py-2 rounded-xl bg-red-600 text-white font-bold text-xs cursor-pointer"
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
