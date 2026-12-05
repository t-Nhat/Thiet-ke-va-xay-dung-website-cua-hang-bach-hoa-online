"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Package } from "lucide-react";

import { useAdmin } from "@/context/AdminContext";
import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from "@/data/adminMockData";
import { formatVnd } from "@/lib/utils";
import type { AdminProduct, ProductInput } from "@/types/admin";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Form, FormActions, FormField } from "@/components/ui/form";
import { ConfirmModal, Modal } from "@/components/ui/modal";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";

const DEFAULT_IMAGE_URL =
  "https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653";

interface ProductFormState {
  name: string;
  category: string;
  unit: string;
  brand: string;
  price: string;
  originalPrice: string;
  totalStock: string;
  image: string;
  description: string;
  isFlashSale: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  category: PRODUCT_CATEGORIES[0] ?? "Đồ uống các loại",
  unit: PRODUCT_UNITS[0] ?? "Gói",
  brand: "",
  price: "",
  originalPrice: "",
  totalStock: "50",
  image: DEFAULT_IMAGE_URL,
  description: "",
  isFlashSale: false,
};

function toFormState(product: AdminProduct): ProductFormState {
  return {
    name: product.name,
    category: product.category,
    unit: product.unit,
    brand: product.brand,
    price: String(product.price),
    originalPrice: product.originalPrice ? String(product.originalPrice) : "",
    totalStock: String(product.totalStock),
    image: product.image,
    description: product.description ?? "",
    isFlashSale: product.isFlashSale,
  };
}

export default function AdminProductsPage() {
  const { products, addProduct, updateProduct, deleteProduct } = useAdmin();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(
    null
  );
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<keyof ProductFormState, string>>
  >({});

  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(
    null
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.brand.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === "all" || product.category === categoryFilter;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "low" &&
          product.totalStock > 0 &&
          product.totalStock <= 15) ||
        (stockFilter === "out" && product.totalStock <= 0);
      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchQuery, categoryFilter, stockFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormState(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (product: AdminProduct) => {
    setEditingProduct(product);
    setFormState(toFormState(product));
    setErrors({});
    setModalOpen(true);
  };

  const validateForm = (): boolean => {
    const nextErrors: Partial<Record<keyof ProductFormState, string>> = {};
    const priceNum = Number(formState.price);
    const originalNum = formState.originalPrice
      ? Number(formState.originalPrice)
      : undefined;
    const stockNum = Number(formState.totalStock);

    if (!formState.name.trim()) {
      nextErrors.name = "Vui lòng nhập tên sản phẩm.";
    }
    if (!formState.brand.trim()) {
      nextErrors.brand = "Vui lòng nhập thương hiệu.";
    }
    if (!formState.price || Number.isNaN(priceNum) || priceNum <= 0) {
      nextErrors.price = "Giá bán phải lớn hơn 0.";
    }
    if (
      originalNum !== undefined &&
      (Number.isNaN(originalNum) || originalNum < priceNum)
    ) {
      nextErrors.originalPrice = "Giá gốc phải lớn hơn hoặc bằng giá bán.";
    }
    if (
      formState.totalStock === "" ||
      Number.isNaN(stockNum) ||
      stockNum < 0
    ) {
      nextErrors.totalStock = "Tồn kho phải từ 0 trở lên.";
    }
    if (!formState.image.trim()) {
      nextErrors.image = "Vui lòng nhập URL hình ảnh sản phẩm.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validateForm()) return;

    const price = Math.round(Number(formState.price));
    const originalPrice = formState.originalPrice
      ? Math.round(Number(formState.originalPrice))
      : undefined;
    const discountPercent =
      originalPrice && originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    const payload: ProductInput = {
      name: formState.name.trim(),
      category: formState.category,
      unit: formState.unit,
      brand: formState.brand.trim(),
      price,
      originalPrice,
      discountPercent,
      totalStock: Math.round(Number(formState.totalStock)),
      image: formState.image.trim(),
      description: formState.description.trim() || undefined,
      isFlashSale: formState.isFlashSale,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
      toast.success("Đã cập nhật sản phẩm", payload.name);
    } else {
      addProduct(payload);
      toast.success("Đã thêm sản phẩm mới", payload.name);
    }

    setModalOpen(false);
  };

  const columns: DataTableColumn<AdminProduct>[] = [
    {
      key: "product",
      header: "Sản phẩm",
      render: (product) => (
        <div className="flex items-center gap-3 min-w-[240px]">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center">
            {product.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.image}
                alt={product.name}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <Package className="h-5 w-5 text-gray-400" />
            )}
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 font-semibold text-gray-900">
              {product.name}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
              <span>{product.brand}</span>
              <span>•</span>
              <span>ĐVT: {product.unit}</span>
              {product.isFlashSale && (
                <span className="rounded-full bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600">
                  Flash Sale
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Danh mục",
      render: (product) => (
        <span className="inline-flex rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
          {product.category}
        </span>
      ),
    },
    {
      key: "price",
      header: "Giá bán",
      align: "right",
      render: (product) => (
        <div className="whitespace-nowrap">
          <span className="font-bold text-[#1b7dae]">
            {formatVnd(product.price)}
          </span>
          {product.originalPrice && product.originalPrice > product.price && (
            <p className="text-[11px] text-gray-400 line-through">
              {formatVnd(product.originalPrice)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "stock",
      header: "Tồn kho",
      align: "center",
      render: (product) => {
        const badgeClass =
          product.totalStock <= 0
            ? "bg-red-50 text-red-700 border-red-200"
            : product.totalStock <= 15
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200";
        return (
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
          >
            {product.totalStock <= 0
              ? "Hết hàng"
              : `${product.totalStock} ${product.unit.toLowerCase()}`}
          </span>
        );
      },
    },
    {
      key: "sold",
      header: "Đã bán",
      align: "center",
      render: (product) => (
        <span className="text-xs font-medium text-gray-600">
          {product.soldCount}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (product) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => openEditModal(product)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Sửa
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="xs"
            onClick={() => setDeletingProduct(product)}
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
            Danh sách sản phẩm ({filteredProducts.length})
          </h2>
          <p className="text-xs text-gray-500">
            Thêm mới, cập nhật giá bán, tồn kho và thông tin sản phẩm
          </p>
        </div>

        <Button
          type="button"
          onClick={openAddModal}
          className="h-9 bg-[#1b7dae] px-4 text-white hover:bg-[#145d82] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Thêm sản phẩm
        </Button>
      </div>

      <DataTable
        data={filteredProducts}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="Không tìm thấy sản phẩm phù hợp"
        emptyDescription="Thử xóa bộ lọc tìm kiếm hoặc thêm sản phẩm mới."
        toolbar={
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Tìm theo tên sản phẩm, thương hiệu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="md:col-span-4">
              <Select
                aria-label="Lọc theo danh mục"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">Tất cả danh mục</option>
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Lọc theo tồn kho"
                value={stockFilter}
                onChange={(e) =>
                  setStockFilter(e.target.value as "all" | "low" | "out")
                }
              >
                <option value="all">Tất cả tồn kho</option>
                <option value="low">Sắp hết (&le; 15)</option>
                <option value="out">Hết hàng (0)</option>
              </Select>
            </div>
          </div>
        }
      />

      {/* Add / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? "Cập nhật sản phẩm" : "Thêm sản phẩm mới"}
        description="Điền đầy đủ thông tin sản phẩm bên dưới."
        size="lg"
      >
        <Form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Tên sản phẩm"
              htmlFor="prod-name"
              required
              error={errors.name}
              className="sm:col-span-2"
            >
              <Input
                id="prod-name"
                value={formState.name}
                error={Boolean(errors.name)}
                placeholder="VD: Mì Hảo Hảo tôm chua cay gói 75g"
                onChange={(e) =>
                  setFormState((s) => ({ ...s, name: e.target.value }))
                }
              />
            </FormField>

            <FormField label="Danh mục" htmlFor="prod-category" required>
              <Select
                id="prod-category"
                value={formState.category}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, category: e.target.value }))
                }
              >
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Thương hiệu"
              htmlFor="prod-brand"
              required
              error={errors.brand}
            >
              <Input
                id="prod-brand"
                value={formState.brand}
                error={Boolean(errors.brand)}
                placeholder="VD: Acecook, Vinamilk..."
                onChange={(e) =>
                  setFormState((s) => ({ ...s, brand: e.target.value }))
                }
              />
            </FormField>

            <FormField label="Đơn vị tính" htmlFor="prod-unit" required>
              <Select
                id="prod-unit"
                value={formState.unit}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, unit: e.target.value }))
                }
              >
                {PRODUCT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Số lượng tồn kho"
              htmlFor="prod-stock"
              required
              error={errors.totalStock}
            >
              <Input
                id="prod-stock"
                type="number"
                min={0}
                value={formState.totalStock}
                error={Boolean(errors.totalStock)}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, totalStock: e.target.value }))
                }
              />
            </FormField>

            <FormField
              label="Giá bán (VNĐ)"
              htmlFor="prod-price"
              required
              error={errors.price}
            >
              <Input
                id="prod-price"
                type="number"
                min={1}
                value={formState.price}
                error={Boolean(errors.price)}
                placeholder="VD: 5000"
                onChange={(e) =>
                  setFormState((s) => ({ ...s, price: e.target.value }))
                }
              />
            </FormField>

            <FormField
              label="Giá gốc (VNĐ)"
              htmlFor="prod-original-price"
              hint="Để trống nếu không có khuyến mãi"
              error={errors.originalPrice}
            >
              <Input
                id="prod-original-price"
                type="number"
                min={0}
                value={formState.originalPrice}
                error={Boolean(errors.originalPrice)}
                placeholder="VD: 6000"
                onChange={(e) =>
                  setFormState((s) => ({ ...s, originalPrice: e.target.value }))
                }
              />
            </FormField>

            <FormField
              label="URL hình ảnh"
              htmlFor="prod-image"
              required
              error={errors.image}
              className="sm:col-span-2"
            >
              <div className="flex items-center gap-3">
                <Input
                  id="prod-image"
                  value={formState.image}
                  error={Boolean(errors.image)}
                  placeholder="https://..."
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, image: e.target.value }))
                  }
                />
                {formState.image && (
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={formState.image}
                      alt="Xem trước"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </div>
            </FormField>

            <FormField
              label="Mô tả ngắn"
              htmlFor="prod-desc"
              className="sm:col-span-2"
            >
              <Textarea
                id="prod-desc"
                value={formState.description}
                placeholder="Mô tả thành phần, quy cách đóng gói..."
                onChange={(e) =>
                  setFormState((s) => ({ ...s, description: e.target.value }))
                }
              />
            </FormField>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isFlashSale}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      isFlashSale: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-[#1b7dae]"
                />
                Hiển thị trong mục Flash Sale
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
              {editingProduct ? "Lưu thay đổi" : "Thêm sản phẩm"}
            </Button>
          </FormActions>
        </Form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={() => {
          if (!deletingProduct) return;
          deleteProduct(deletingProduct.id);
          toast.success("Đã xóa sản phẩm", deletingProduct.name);
        }}
        title="Xóa sản phẩm"
        message={`Bạn có chắc muốn xóa sản phẩm "${deletingProduct?.name ?? ""}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa sản phẩm"
      />
    </div>
  );
}
