"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  CheckCircle2,
  Eye,
  Landmark,
  Banknote,
  MapPin,
  Phone,
} from "lucide-react";

import { useAdmin } from "@/context/AdminContext";
import { formatDateTime, formatVnd } from "@/lib/utils";
import {
  DELIVERY_STATUS_META,
  PAYMENT_METHOD_META,
  PAYMENT_STATUS_META,
} from "@/lib/adminBadges";
import type {
  AdminOrder,
  DeliveryStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/admin";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Form, FormActions, FormField } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";

const DELIVERY_STATUS_OPTIONS: DeliveryStatus[] = [
  "pending",
  "preparing",
  "shipping",
  "delivered",
  "cancelled",
];

export default function AdminOrdersPage() {
  const { orders, confirmBankTransferPayment, updateOrderDeliveryStatus } =
    useAdmin();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "all" | PaymentMethod
  >("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    "all" | PaymentStatus
  >("all");
  const [deliveryFilter, setDeliveryFilter] = useState<"all" | DeliveryStatus>(
    "all"
  );

  const [detailOrder, setDetailOrder] = useState<AdminOrder | null>(null);
  const [verifyingOrder, setVerifyingOrder] = useState<AdminOrder | null>(null);
  const [transferRefInput, setTransferRefInput] = useState("");

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesSearch =
        !q ||
        order.code.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        (order.transferReference &&
          order.transferReference.toLowerCase().includes(q));

      const matchesMethod =
        paymentMethodFilter === "all" ||
        order.paymentMethod === paymentMethodFilter;

      const matchesPaymentStatus =
        paymentStatusFilter === "all" ||
        order.paymentStatus === paymentStatusFilter;

      const matchesDelivery =
        deliveryFilter === "all" || order.deliveryStatus === deliveryFilter;

      return (
        matchesSearch &&
        matchesMethod &&
        matchesPaymentStatus &&
        matchesDelivery
      );
    });
  }, [
    orders,
    searchQuery,
    paymentMethodFilter,
    paymentStatusFilter,
    deliveryFilter,
  ]);

  const pendingBankCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentMethod === "bank_transfer" &&
          o.paymentStatus !== "paid" &&
          o.deliveryStatus !== "cancelled"
      ).length,
    [orders]
  );

  const openVerifyModal = (order: AdminOrder) => {
    setVerifyingOrder(order);
    setTransferRefInput(order.transferReference ?? "");
  };

  const handleConfirmTransfer = (event: React.FormEvent) => {
    event.preventDefault();
    if (!verifyingOrder) return;
    confirmBankTransferPayment(verifyingOrder.id, transferRefInput);
    toast.success(
      "Đã xác nhận nhận tiền chuyển khoản",
      `Đơn ${verifyingOrder.code} (${formatVnd(verifyingOrder.totalAmount)}) đã chuyển sang Đã thanh toán.`
    );
    setVerifyingOrder(null);
  };

  const handleDeliveryChange = (order: AdminOrder, nextStatus: DeliveryStatus) => {
    if (order.deliveryStatus === nextStatus) return;
    updateOrderDeliveryStatus(order.id, nextStatus);
    toast.success(
      "Đã cập nhật trạng thái giao hàng",
      `Đơn ${order.code}: ${DELIVERY_STATUS_META[nextStatus].label}`
    );
  };

  const columns: DataTableColumn<AdminOrder>[] = [
    {
      key: "code",
      header: "Mã đơn / Ngày đặt",
      render: (order) => (
        <div className="min-w-[140px]">
          <span className="font-bold text-gray-900">{order.code}</span>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {formatDateTime(order.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Khách hàng",
      render: (order) => (
        <div className="min-w-[160px]">
          <p className="font-semibold text-gray-900">{order.customerName}</p>
          <p className="text-xs text-gray-500">{order.customerPhone}</p>
          <p className="mt-0.5 text-[11px] text-gray-400">
            {order.items.reduce((sum, i) => sum + i.quantity, 0)} sản phẩm
            {order.voucherCode ? ` • Mã ${order.voucherCode}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "total",
      header: "Tổng tiền",
      align: "right",
      render: (order) => (
        <span className="whitespace-nowrap font-bold text-gray-900">
          {formatVnd(order.totalAmount)}
        </span>
      ),
    },
    {
      key: "payment",
      header: "Phương thức & Thanh toán",
      render: (order) => {
        const method = PAYMENT_METHOD_META[order.paymentMethod];
        const status = PAYMENT_STATUS_META[order.paymentStatus];
        return (
          <div className="min-w-[175px] space-y-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${method.badgeClass}`}
            >
              {order.paymentMethod === "cod" ? (
                <Banknote className="h-3 w-3" />
              ) : (
                <Landmark className="h-3 w-3" />
              )}
              {method.label}
            </span>
            <div>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.badgeClass}`}
              >
                {status.label}
              </span>
            </div>
            {order.paymentMethod === "bank_transfer" &&
              order.transferReference && (
                <p className="text-[11px] text-gray-500">
                  ND: {order.transferReference}
                </p>
              )}
          </div>
        );
      },
    },
    {
      key: "delivery",
      header: "Trạng thái giao hàng",
      render: (order) => (
        <div className="min-w-[175px]">
          <Select
            aria-label={`Cập nhật trạng thái giao hàng cho ${order.code}`}
            value={order.deliveryStatus}
            onChange={(e) =>
              handleDeliveryChange(order, e.target.value as DeliveryStatus)
            }
            className="h-8 text-xs font-medium"
          >
            {DELIVERY_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {DELIVERY_STATUS_META[status].label}
              </option>
            ))}
          </Select>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (order) => {
        const canConfirmTransfer =
          order.paymentMethod === "bank_transfer" &&
          order.paymentStatus !== "paid" &&
          order.deliveryStatus !== "cancelled";

        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5 min-w-[190px]">
            {canConfirmTransfer && (
              <Button
                type="button"
                size="xs"
                onClick={() => openVerifyModal(order)}
                className="bg-emerald-600 px-2.5 text-white hover:bg-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Xác nhận đã nhận tiền
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setDetailOrder(order)}
            >
              <Eye className="h-3.5 w-3.5" />
              Chi tiết
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Quản lý đơn hàng ({filteredOrders.length} / {orders.length})
          </h2>
          <p className="text-xs text-gray-500">
            Lọc theo COD / chuyển khoản, xác nhận tiền chuyển khoản và cập nhật
            trạng thái giao hàng
          </p>
        </div>

        {pendingBankCount > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setPaymentMethodFilter("bank_transfer");
              setPaymentStatusFilter("pending_verification");
            }}
            className="border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 cursor-pointer"
          >
            Lọc {pendingBankCount} đơn chờ xác nhận CK
          </Button>
        )}
      </div>

      <DataTable
        data={filteredOrders}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="Không có đơn hàng phù hợp"
        emptyDescription="Thử điều chỉnh bộ lọc phương thức thanh toán hoặc trạng thái."
        toolbar={
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Tìm mã đơn, tên khách, SĐT, mã CK..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Lọc theo phương thức thanh toán"
                value={paymentMethodFilter}
                onChange={(e) =>
                  setPaymentMethodFilter(
                    e.target.value as "all" | PaymentMethod
                  )
                }
              >
                <option value="all">Tất cả phương thức</option>
                <option value="cod">COD (Tiền mặt)</option>
                <option value="bank_transfer">Chuyển khoản</option>
              </Select>
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Lọc theo trạng thái thanh toán"
                value={paymentStatusFilter}
                onChange={(e) =>
                  setPaymentStatusFilter(
                    e.target.value as "all" | PaymentStatus
                  )
                }
              >
                <option value="all">Tất cả TT thanh toán</option>
                <option value="unpaid">Chưa thanh toán</option>
                <option value="pending_verification">Chờ xác nhận CK</option>
                <option value="paid">Đã thanh toán</option>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Lọc theo trạng thái giao hàng"
                value={deliveryFilter}
                onChange={(e) =>
                  setDeliveryFilter(e.target.value as "all" | DeliveryStatus)
                }
              >
                <option value="all">Mọi TT giao</option>
                {DELIVERY_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {DELIVERY_STATUS_META[status].label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        }
      />

      {/* Confirm Bank Transfer Modal */}
      <Modal
        open={Boolean(verifyingOrder)}
        onClose={() => setVerifyingOrder(null)}
        title="Xác nhận đã nhận tiền chuyển khoản"
        description={
          verifyingOrder
            ? `Đơn hàng ${verifyingOrder.code} • Số tiền cần nhận: ${formatVnd(verifyingOrder.totalAmount)}`
            : undefined
        }
        size="sm"
      >
        <Form onSubmit={handleConfirmTransfer}>
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-gray-700 space-y-1">
            <p>
              Khách hàng: <strong>{verifyingOrder?.customerName}</strong> (
              {verifyingOrder?.customerPhone})
            </p>
            <p>
              Số tiền thanh toán:{" "}
              <strong className="text-[#1b7dae]">
                {formatVnd(verifyingOrder?.totalAmount ?? 0)}
              </strong>
            </p>
          </div>

          <FormField
            label="Mã giao dịch / Nội dung đối soát ngân hàng"
            htmlFor="transfer-ref"
            hint="Ghi chú lại mã tham chiếu sao kê để dễ kiểm tra sau này"
          >
            <Input
              id="transfer-ref"
              value={transferRefInput}
              onChange={(e) => setTransferRefInput(e.target.value)}
              placeholder="VD: VCB FT26339102 - BHNN001"
            />
          </FormField>

          <FormActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVerifyingOrder(null)}
            >
              Đóng
            </Button>
            <Button
              type="submit"
              className="bg-emerald-600 px-4 text-white hover:bg-emerald-700 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Xác nhận đã nhận tiền
            </Button>
          </FormActions>
        </Form>
      </Modal>

      {/* Order Detail Modal */}
      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={`Chi tiết đơn hàng ${detailOrder?.code ?? ""}`}
        description={
          detailOrder
            ? `Đặt lúc ${formatDateTime(detailOrder.createdAt)}`
            : undefined
        }
        size="lg"
        footer={
          detailOrder && (
            <>
              {detailOrder.paymentMethod === "bank_transfer" &&
                detailOrder.paymentStatus !== "paid" &&
                detailOrder.deliveryStatus !== "cancelled" && (
                  <Button
                    type="button"
                    className="bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                    onClick={() => {
                      const target = detailOrder;
                      setDetailOrder(null);
                      openVerifyModal(target);
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Xác nhận đã nhận tiền CK
                  </Button>
                )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setDetailOrder(null)}
              >
                Đóng
              </Button>
            </>
          )
        }
      >
        {detailOrder && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Thông tin nhận hàng
                </p>
                <p className="font-semibold text-gray-900">
                  {detailOrder.customerName}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-gray-600">
                  <Phone className="h-3.5 w-3.5 text-gray-400" />
                  {detailOrder.customerPhone}
                </p>
                <p className="flex items-start gap-1.5 text-xs text-gray-600">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span>{detailOrder.shippingAddress}</span>
                </p>
                {detailOrder.note && (
                  <p className="text-xs italic text-gray-500">
                    Ghi chú: {detailOrder.note}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Thanh toán & Giao hàng
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PAYMENT_METHOD_META[detailOrder.paymentMethod].badgeClass}`}
                  >
                    {PAYMENT_METHOD_META[detailOrder.paymentMethod].label}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${PAYMENT_STATUS_META[detailOrder.paymentStatus].badgeClass}`}
                  >
                    {PAYMENT_STATUS_META[detailOrder.paymentStatus].label}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${DELIVERY_STATUS_META[detailOrder.deliveryStatus].badgeClass}`}
                  >
                    {DELIVERY_STATUS_META[detailOrder.deliveryStatus].label}
                  </span>
                </div>
                {detailOrder.transferReference && (
                  <p className="text-xs text-gray-600">
                    Tham chiếu CK:{" "}
                    <strong>{detailOrder.transferReference}</strong>
                  </p>
                )}
                {detailOrder.paidAt && (
                  <p className="text-xs text-emerald-700">
                    Xác nhận thanh toán: {formatDateTime(detailOrder.paidAt)}
                  </p>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-200">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 text-gray-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">
                      Sản phẩm
                    </th>
                    <th className="px-3 py-2 text-center font-semibold">SL</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Đơn giá
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Thành tiền
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {detailOrder.items.map((item) => (
                    <tr key={item.productId}>
                      <td className="px-3 py-2.5 font-medium text-gray-800">
                        {item.productName}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatVnd(item.unitPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        {formatVnd(item.unitPrice * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ml-auto max-w-xs space-y-1.5 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Tạm tính:</span>
                <span>{formatVnd(detailOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Phí giao hàng:</span>
                <span>{formatVnd(detailOrder.shippingFee)}</span>
              </div>
              {detailOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Giảm giá
                    {detailOrder.voucherCode
                      ? ` (${detailOrder.voucherCode})`
                      : ""}
                    :
                  </span>
                  <span>-{formatVnd(detailOrder.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-200 pt-2 text-sm font-bold text-gray-900">
                <span>Tổng thanh toán:</span>
                <span className="text-[#1b7dae]">
                  {formatVnd(detailOrder.totalAmount)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
