"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Power } from "lucide-react";

import { useAdmin } from "@/context/AdminContext";
import { formatVnd } from "@/lib/utils";
import type {
  AdminVoucher,
  VoucherDiscountType,
  VoucherInput,
} from "@/types/admin";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Form, FormActions, FormField } from "@/components/ui/form";
import { ConfirmModal, Modal } from "@/components/ui/modal";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";

interface VoucherFormState {
  code: string;
  description: string;
  discountType: VoucherDiscountType;
  discountValue: string;
  maxDiscount: string;
  minOrderAmount: string;
  usageLimit: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

const EMPTY_VOUCHER_FORM: VoucherFormState = {
  code: "",
  description: "",
  discountType: "fixed",
  discountValue: "",
  maxDiscount: "",
  minOrderAmount: "100000",
  usageLimit: "100",
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  isActive: true,
};

function toVoucherFormState(voucher: AdminVoucher): VoucherFormState {
  return {
    code: voucher.code,
    description: voucher.description,
    discountType: voucher.discountType,
    discountValue: String(voucher.discountValue),
    maxDiscount: voucher.maxDiscount ? String(voucher.maxDiscount) : "",
    minOrderAmount: String(voucher.minOrderAmount),
    usageLimit: String(voucher.usageLimit),
    startDate: voucher.startDate,
    endDate: voucher.endDate,
    isActive: voucher.isActive,
  };
}

export default function AdminVouchersPage() {
  const {
    vouchers,
    addVoucher,
    updateVoucher,
    toggleVoucherStatus,
    deleteVoucher,
  } = useAdmin();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<AdminVoucher | null>(
    null
  );
  const [formState, setFormState] =
    useState<VoucherFormState>(EMPTY_VOUCHER_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<keyof VoucherFormState, string>>
  >({});

  const [deletingVoucher, setDeletingVoucher] = useState<AdminVoucher | null>(
    null
  );

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((voucher) => {
      const matchesSearch =
        !q ||
        voucher.code.toLowerCase().includes(q) ||
        voucher.description.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && voucher.isActive) ||
        (statusFilter === "inactive" && !voucher.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [vouchers, searchQuery, statusFilter]);

  const openAddModal = () => {
    setEditingVoucher(null);
    setFormState(EMPTY_VOUCHER_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (voucher: AdminVoucher) => {
    setEditingVoucher(voucher);
    setFormState(toVoucherFormState(voucher));
    setErrors({});
    setModalOpen(true);
  };

  const validateForm = (): boolean => {
    const nextErrors: Partial<Record<keyof VoucherFormState, string>> = {};
    const normalizedCode = formState.code.trim().toUpperCase();
    const discountNum = Number(formState.discountValue);
    const minOrderNum = Number(formState.minOrderAmount);
    const limitNum = Number(formState.usageLimit);

    if (!normalizedCode) {
      nextErrors.code = "Vui lòng nhập mã voucher.";
    } else if (!/^[A-Z0-9_-]{3,24}$/.test(normalizedCode)) {
      nextErrors.code =
        "Mã chỉ gồm chữ không dấu, số, dấu gạch ngang/dưới (3-24 ký tự).";
    } else {
      const duplicate = vouchers.some(
        (v) => v.code === normalizedCode && v.id !== editingVoucher?.id
      );
      if (duplicate) {
        nextErrors.code = "Mã voucher này đã tồn tại.";
      }
    }

    if (!formState.description.trim()) {
      nextErrors.description = "Vui lòng nhập mô tả ưu đãi.";
    }

    if (
      !formState.discountValue ||
      Number.isNaN(discountNum) ||
      discountNum <= 0
    ) {
      nextErrors.discountValue = "Mức giảm phải lớn hơn 0.";
    } else if (formState.discountType === "percent" && discountNum > 100) {
      nextErrors.discountValue = "Giảm theo % không được vượt quá 100%.";
    }

    if (
      formState.minOrderAmount === "" ||
      Number.isNaN(minOrderNum) ||
      minOrderNum < 0
    ) {
      nextErrors.minOrderAmount = "Đơn tối thiểu phải từ 0 trở lên.";
    }

    if (!formState.usageLimit || Number.isNaN(limitNum) || limitNum < 1) {
      nextErrors.usageLimit = "Giới hạn lượt dùng phải từ 1 trở lên.";
    }

    if (
      formState.startDate &&
      formState.endDate &&
      formState.endDate < formState.startDate
    ) {
      nextErrors.endDate = "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validateForm()) return;

    const payload: VoucherInput = {
      code: formState.code.trim().toUpperCase(),
      description: formState.description.trim(),
      discountType: formState.discountType,
      discountValue: Math.round(Number(formState.discountValue)),
      maxDiscount:
        formState.discountType === "percent" && formState.maxDiscount
          ? Math.round(Number(formState.maxDiscount))
          : undefined,
      minOrderAmount: Math.round(Number(formState.minOrderAmount)),
      usageLimit: Math.round(Number(formState.usageLimit)),
      startDate: formState.startDate,
      endDate: formState.endDate,
      isActive: formState.isActive,
    };

    if (editingVoucher) {
      updateVoucher(editingVoucher.id, payload);
      toast.success("Đã cập nhật voucher", payload.code);
    } else {
      addVoucher(payload);
      toast.success("Đã tạo voucher mới", payload.code);
    }

    setModalOpen(false);
  };

  const columns: DataTableColumn<AdminVoucher>[] = [
    {
      key: "code",
      header: "Mã Voucher",
      render: (voucher) => (
        <div className="min-w-[180px]">
          <span className="inline-block rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1b7dae]">
            {voucher.code}
          </span>
          <p className="mt-1 line-clamp-2 text-xs text-gray-600">
            {voucher.description}
          </p>
        </div>
      ),
    },
    {
      key: "discount",
      header: "Ưu đãi",
      render: (voucher) => (
        <div className="whitespace-nowrap">
          <span className="font-bold text-gray-900">
            {voucher.discountType === "percent"
              ? `Giảm ${voucher.discountValue}%`
              : `Giảm ${formatVnd(voucher.discountValue)}`}
          </span>
          {voucher.discountType === "percent" && voucher.maxDiscount && (
            <p className="text-[11px] text-gray-500">
              Tối đa {formatVnd(voucher.maxDiscount)}
            </p>
          )}
          <p className="text-[11px] text-gray-500">
            Đơn từ {formatVnd(voucher.minOrderAmount)}
          </p>
        </div>
      ),
    },
    {
      key: "usage",
      header: "Lượt dùng",
      align: "center",
      render: (voucher) => {
        const pct = Math.min(
          100,
          Math.round((voucher.usedCount / Math.max(1, voucher.usageLimit)) * 100)
        );
        return (
          <div className="mx-auto w-28">
            <div className="flex justify-between text-[11px] font-medium text-gray-600">
              <span>{voucher.usedCount}</span>
              <span>/ {voucher.usageLimit}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-[#1b7dae]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "period",
      header: "Thời hạn",
      render: (voucher) => (
        <div className="whitespace-nowrap text-xs text-gray-600">
          <p>Từ: {voucher.startDate}</p>
          <p>Đến: {voucher.endDate}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      align: "center",
      render: (voucher) => (
        <span
          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            voucher.isActive
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-gray-200 bg-gray-100 text-gray-600"
          }`}
        >
          {voucher.isActive ? "Đang bật" : "Tạm khóa"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (voucher) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => {
              toggleVoucherStatus(voucher.id);
              toast.info(
                voucher.isActive ? "Đã tạm khóa voucher" : "Đã kích hoạt voucher",
                voucher.code
              );
            }}
          >
            <Power className="h-3.5 w-3.5" />
            {voucher.isActive ? "Khóa" : "Bật"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => openEditModal(voucher)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Sửa
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="xs"
            onClick={() => setDeletingVoucher(voucher)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Danh sách voucher ({filteredVouchers.length})
          </h2>
          <p className="text-xs text-gray-500">
            Tạo mã giảm giá, giới hạn lượt sử dụng và bật/tắt trạng thái áp dụng
          </p>
        </div>

        <Button
          type="button"
          onClick={openAddModal}
          className="h-9 bg-[#1b7dae] px-4 text-white hover:bg-[#145d82] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Tạo voucher
        </Button>
      </div>

      <DataTable
        data={filteredVouchers}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="Chưa có voucher nào phù hợp"
        emptyDescription="Thử đổi bộ lọc hoặc tạo mới mã khuyến mãi."
        toolbar={
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Tìm theo mã voucher hoặc mô tả..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="md:col-span-4">
              <Select
                aria-label="Lọc theo trạng thái voucher"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | "active" | "inactive"
                  )
                }
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="active">Đang bật</option>
                <option value="inactive">Đang tạm khóa</option>
              </Select>
            </div>
          </div>
        }
      />

      {/* Add / Edit Voucher Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingVoucher ? "Cập nhật voucher" : "Tạo voucher mới"}
        description="Thiết lập điều kiện áp dụng và mức giảm cho khách hàng."
        size="lg"
      >
        <Form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Mã voucher"
              htmlFor="voucher-code"
              required
              error={errors.code}
            >
              <Input
                id="voucher-code"
                value={formState.code}
                error={Boolean(errors.code)}
                placeholder="VD: NHUNGOC50K"
                className="font-mono uppercase"
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    code: e.target.value.toUpperCase(),
                  }))
                }
              />
            </FormField>

            <FormField label="Loại giảm giá" htmlFor="voucher-type" required>
              <Select
                id="voucher-type"
                value={formState.discountType}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    discountType: e.target.value as VoucherDiscountType,
                  }))
                }
              >
                <option value="fixed">Giảm cố định (VNĐ)</option>
                <option value="percent">Giảm theo phần trăm (%)</option>
              </Select>
            </FormField>

            <FormField
              label={
                formState.discountType === "percent"
                  ? "Phần trăm giảm (%)"
                  : "Số tiền giảm (VNĐ)"
              }
              htmlFor="voucher-value"
              required
              error={errors.discountValue}
            >
              <Input
                id="voucher-value"
                type="number"
                min={1}
                max={formState.discountType === "percent" ? 100 : undefined}
                value={formState.discountValue}
                error={Boolean(errors.discountValue)}
                placeholder={
                  formState.discountType === "percent" ? "VD: 10" : "VD: 50000"
                }
                onChange={(e) =>
                  setFormState((s) => ({ ...s, discountValue: e.target.value }))
                }
              />
            </FormField>

            {formState.discountType === "percent" ? (
              <FormField
                label="Giảm tối đa (VNĐ)"
                htmlFor="voucher-max"
                hint="Để trống nếu không giới hạn mức giảm tối đa"
              >
                <Input
                  id="voucher-max"
                  type="number"
                  min={0}
                  value={formState.maxDiscount}
                  placeholder="VD: 40000"
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, maxDiscount: e.target.value }))
                  }
                />
              </FormField>
            ) : (
              <FormField
                label="Đơn hàng tối thiểu (VNĐ)"
                htmlFor="voucher-min-order"
                required
                error={errors.minOrderAmount}
              >
                <Input
                  id="voucher-min-order"
                  type="number"
                  min={0}
                  value={formState.minOrderAmount}
                  error={Boolean(errors.minOrderAmount)}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      minOrderAmount: e.target.value,
                    }))
                  }
                />
              </FormField>
            )}

            {formState.discountType === "percent" && (
              <FormField
                label="Đơn hàng tối thiểu (VNĐ)"
                htmlFor="voucher-min-order-pct"
                required
                error={errors.minOrderAmount}
              >
                <Input
                  id="voucher-min-order-pct"
                  type="number"
                  min={0}
                  value={formState.minOrderAmount}
                  error={Boolean(errors.minOrderAmount)}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      minOrderAmount: e.target.value,
                    }))
                  }
                />
              </FormField>
            )}

            <FormField
              label="Giới hạn lượt sử dụng"
              htmlFor="voucher-limit"
              required
              error={errors.usageLimit}
            >
              <Input
                id="voucher-limit"
                type="number"
                min={1}
                value={formState.usageLimit}
                error={Boolean(errors.usageLimit)}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, usageLimit: e.target.value }))
                }
              />
            </FormField>

            <FormField label="Ngày bắt đầu" htmlFor="voucher-start" required>
              <Input
                id="voucher-start"
                type="date"
                value={formState.startDate}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, startDate: e.target.value }))
                }
              />
            </FormField>

            <FormField
              label="Ngày kết thúc"
              htmlFor="voucher-end"
              required
              error={errors.endDate}
            >
              <Input
                id="voucher-end"
                type="date"
                value={formState.endDate}
                error={Boolean(errors.endDate)}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, endDate: e.target.value }))
                }
              />
            </FormField>

            <FormField
              label="Mô tả chương trình"
              htmlFor="voucher-desc"
              required
              error={errors.description}
              className="sm:col-span-2"
            >
              <Textarea
                id="voucher-desc"
                value={formState.description}
                error={Boolean(errors.description)}
                placeholder="VD: Giảm 50.000₫ cho đơn hàng từ 350.000₫"
                onChange={(e) =>
                  setFormState((s) => ({ ...s, description: e.target.value }))
                }
              />
            </FormField>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, isActive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-[#1b7dae]"
                />
                Kích hoạt voucher ngay sau khi lưu
              </label>
            </div>
          </div>

          <FormActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              className="bg-[#1b7dae] px-4 text-white hover:bg-[#145d82] cursor-pointer"
            >
              {editingVoucher ? "Lưu voucher" : "Tạo voucher"}
            </Button>
          </FormActions>
        </Form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deletingVoucher)}
        onClose={() => setDeletingVoucher(null)}
        onConfirm={() => {
          if (!deletingVoucher) return;
          deleteVoucher(deletingVoucher.id);
          toast.success("Đã xóa voucher", deletingVoucher.code);
        }}
        title="Xóa voucher"
        message={`Bạn có chắc muốn xóa mã voucher "${deletingVoucher?.code ?? ""}"?`}
        confirmLabel="Xóa voucher"
      />
    </div>
  );
}
