"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
  toolbar?: React.ReactNode;
  className?: string;
}

const ALIGN_CLASSES = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

/**
 * Reusable typed data table with optional toolbar, empty state, and client-side pagination.
 */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  emptyTitle = "Không có dữ liệu",
  emptyDescription = "Thử thay đổi bộ lọc hoặc thêm mới dữ liệu.",
  pageSize = 10,
  toolbar,
  className,
}: DataTableProps<T>) {
  const [page, setPage] = React.useState(1);

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, safePage, pageSize]);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xs",
        className
      )}
    >
      {toolbar && (
        <div className="border-b border-gray-100 p-4">{toolbar}</div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/80 text-xs font-semibold uppercase tracking-wider text-gray-500">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "whitespace-nowrap px-4 py-3",
                    ALIGN_CLASSES[col.align ?? "left"],
                    col.headerClassName
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center"
                >
                  <div className="mx-auto flex max-w-xs flex-col items-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                      <Inbox className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-gray-800">
                      {emptyTitle}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {emptyDescription}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const absoluteIndex = (safePage - 1) * pageSize + idx;
                return (
                  <tr
                    key={rowKey(row, absoluteIndex)}
                    className="transition-colors hover:bg-blue-50/30"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "px-4 py-3 align-middle text-gray-700",
                          ALIGN_CLASSES[col.align ?? "left"],
                          col.className
                        )}
                      >
                        {col.render(row, absoluteIndex)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/50 px-4 py-3 text-xs text-gray-500 sm:flex-row">
          <span>
            Hiển thị{" "}
            <strong className="text-gray-800">
              {(safePage - 1) * pageSize + 1}
            </strong>
            –
            <strong className="text-gray-800">
              {Math.min(safePage * pageSize, data.length)}
            </strong>{" "}
            trên tổng <strong className="text-gray-800">{data.length}</strong>{" "}
            mục
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Trước
              </Button>
              <span className="px-2 font-medium text-gray-700">
                Trang {safePage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
