"use client";

import React, { useState, useMemo } from "react";
import { Users, Sparkles, Search, Award, Lock, Unlock, Plus, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function AdminCustomersTab({ orders }) {
  const { usersList, adjustUserPoints, toggleUserStatus, getPointsHistory } = useAuth();

  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [deltaPoints, setDeltaPoints] = useState(50);
  const [pointReason, setPointReason] = useState("Thưởng khách hàng thân thiết");

  const formatPrice = (p) => new Intl.NumberFormat("vi-VN").format(p || 0) + "₫";

  const enrichedUsers = useMemo(() => {
    return usersList
      .map((u) => {
        const userOrders = orders.filter(
          (o) =>
            o.orderStatus !== "cancelled" &&
            ((o.recipientInfo?.senderEmail &&
              o.recipientInfo.senderEmail.toLowerCase() === u.email?.toLowerCase()) ||
              (o.recipientInfo?.recipientPhone &&
                o.recipientInfo.recipientPhone.replace(/\s+/g, "") === u.phone?.replace(/\s+/g, "")))
        );
        const totalSpent = userOrders.reduce((s, o) => s + (o.total || 0), 0);
        return { ...u, ordersCount: userOrders.length, totalSpent };
      })
      .filter((u) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q)
        );
      });
  }, [usersList, orders, search]);

  const handleAdjustPoints = (e) => {
    e.preventDefault();
    if (!selectedUser || !deltaPoints) return;
    adjustUserPoints(selectedUser.id, Number(deltaPoints), pointReason);
    setSelectedUser(null);
  };

  const selectedHistory = selectedUser ? getPointsHistory(selectedUser.id) : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-gray-100">
          <div>
            <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1b7dae]" />
              Quản Lý Khách Hàng & Điểm Tích Lũy CRM ({enrichedUsers.length})
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Theo dõi hạng thành viên, tổng chi tiêu, điểm tích lũy CRM (tự động cộng khi đơn Hoàn thành) và trạng thái tài khoản
            </p>
          </div>

          <div className="relative w-full sm:w-72 text-xs">
            <input
              type="text"
              placeholder="Tìm tên, email hoặc SĐT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#1b7dae]"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Khách Hàng</th>
                <th className="py-3 px-4">Vai Trò & Đăng Nhập</th>
                <th className="py-3 px-4 text-center">Đơn Hàng / Chi Tiêu</th>
                <th className="py-3 px-4 text-center">Hạng & Điểm CRM</th>
                <th className="py-3 px-4 text-center">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {enrichedUsers.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-gray-900">{u.name}</div>
                    <div className="text-[11px] text-gray-400">{u.email}</div>
                    <div className="text-[11px] text-gray-500 font-mono">{u.phone}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        u.role === "admin"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-blue-50 text-[#1b7dae]"
                      }`}
                    >
                      {u.role === "admin" ? "Quản trị" : "Khách hàng"}
                    </span>
                    <div className="text-[10px] text-gray-400 mt-1">
                      PT: {u.authProvider || "email"}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="font-bold text-gray-900">{u.ordersCount} đơn</div>
                    <div className="text-[11px] font-bold text-[#df4c00]">
                      {formatPrice(u.totalSpent)}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                      <Award className="w-3 h-3" /> {u.points || 0} điểm
                    </span>
                    <div className="text-[10px] text-gray-500 font-semibold mt-0.5">
                      {u.memberLevel || "Thành viên Mới"}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        u.accountStatus === "locked"
                          ? "bg-red-100 text-red-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {u.accountStatus === "locked" ? "Tạm khóa" : "Hoạt động"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUser(u);
                          setDeltaPoints(50);
                          setPointReason("Thưởng điểm chăm sóc khách hàng CRM");
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Điểm CRM
                      </button>
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u.id)}
                          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                            u.accountStatus === "locked"
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-600"
                          }`}
                          title={u.accountStatus === "locked" ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                        >
                          {u.accountStatus === "locked" ? (
                            <Unlock className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust CRM Points Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  Điểm CRM: {selectedUser.name}
                </h3>
                <p className="text-gray-500">
                  Hiện tại: <strong className="text-amber-700">{selectedUser.points || 0} điểm</strong> ({selectedUser.memberLevel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustPoints} className="space-y-3 p-4 rounded-2xl bg-amber-50/50 border border-amber-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Số điểm cộng / trừ
                  </label>
                  <input
                    type="number"
                    required
                    value={deltaPoints}
                    onChange={(e) => setDeltaPoints(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white font-bold text-[#1b7dae]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Lý do điều chỉnh</label>
                  <input
                    type="text"
                    required
                    value={pointReason}
                    onChange={(e) => setPointReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Cập nhật điểm CRM
                </button>
              </div>
            </form>

            <div>
              <div className="font-bold text-gray-800 mb-2">
                Lịch sử tích điểm gần đây ({selectedHistory.length})
              </div>
              {selectedHistory.length === 0 ? (
                <div className="text-center py-4 bg-gray-50 rounded-xl text-gray-400">
                  Chưa có lịch sử giao dịch điểm.
                </div>
              ) : (
                <div className="max-h-44 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-xl">
                  {selectedHistory.slice(0, 10).map((h, i) => (
                    <div key={i} className="px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-gray-800">{h.reason}</div>
                        <div className="text-[10px] text-gray-400">
                          {new Date(h.date).toLocaleString("vi-VN")}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-black ${
                            h.points >= 0 ? "text-emerald-600" : "text-red-600"
                          }`}
                        >
                          {h.points >= 0 ? `+${h.points}` : h.points}
                        </span>
                        <div className="text-[10px] text-gray-400">Số dư: {h.balance}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
