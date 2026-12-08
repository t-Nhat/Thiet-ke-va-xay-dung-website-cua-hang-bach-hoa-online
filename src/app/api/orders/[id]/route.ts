import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { ApiError, apiResponse, notFound, readJsonObject, requireSession, requireStaff } from "@/lib/api/http";
import { readOrder, updateOrderStatus } from "@/lib/orders/repository";
import { canAccessStoreOrder, requireOrderSession } from "@/lib/orders/session";
import { ensurePostgresSchema, hasPostgresConfig, mapPgStoreOrderRow } from "@/lib/postgres";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";

const ORDERS_FILE = path.join(process.cwd(), ".data", "orders.json");

type Context = { params: Promise<{ id: string }> };

function generateStatusHistory(currentStatus: string) {
  const timeNow =
    new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) +
    " - " +
    new Date().toLocaleDateString("vi-VN");

  const stepsDef = [
    {
      status: "pending",
      title: "Đơn hàng đã được tiếp nhận",
      description: "Hệ thống Cửa Hàng Bách Hóa Online đã ghi nhận đơn đặt hàng của bạn.",
    },
    {
      status: "preparing",
      title: "Nhân viên kho đang soạn hàng & đóng thùng",
      description: "Kiểm tra hạn sử dụng và đóng gói cẩn thận các mặt hàng tạp hóa.",
    },
    {
      status: "photo_sent",
      title: "Đã hoàn tất đóng gói & xuất kho",
      description: "Đơn hàng đã được dán mã vận đơn và chuyển sang bộ phận giao vận.",
    },
    {
      status: "delivering",
      title: "Shipper đang trên đường giao hàng",
      description: "Shipper đang vận chuyển đơn hàng tạp hóa tới địa chỉ người nhận.",
    },
    {
      status: "completed",
      title: "Giao hàng thành công & đồng kiểm",
      description: "Khách hàng đồng kiểm tra hàng hoá và nhận hàng thành công.",
    },
  ];

  if (currentStatus === "cancelled") {
    return [
      {
        status: "pending",
        title: "Đơn hàng đã được tiếp nhận",
        description: "Hệ thống Cửa Hàng Bách Hóa Online đã ghi nhận đơn đặt hàng của bạn.",
        time: timeNow,
        completed: true,
        current: false,
      },
      {
        status: "cancelled",
        title: "Đơn hàng đã bị hủy",
        description: "Đơn hàng đã được hủy và hoàn trả số lượng tồn kho.",
        time: timeNow,
        completed: true,
        current: true,
      },
    ];
  }

  const statusOrder = ["pending", "preparing", "photo_sent", "delivering", "completed"];
  const targetIdx = statusOrder.indexOf(currentStatus);

  return stepsDef.map((step, idx) => {
    const isCompleted = targetIdx >= 0 && idx < targetIdx;
    const isCurrent = idx === targetIdx;
    return {
      status: step.status,
      title: step.title,
      description: step.description,
      time: isCompleted || isCurrent ? timeNow : "Dự kiến",
      completed: isCompleted || (isCurrent && currentStatus === "completed"),
      current: isCurrent && currentStatus !== "completed",
    };
  });
}

async function readLocalOrders(): Promise<Record<string, unknown>[]> {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [...INITIAL_GROCERY_ORDERS];
}

async function writeLocalOrders(items: Record<string, unknown>[]) {
  try {
    await fs.mkdir(path.dirname(ORDERS_FILE), { recursive: true });
    await fs.writeFile(ORDERS_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {}
}

export function GET(request: Request, { params }: Context) {
  return apiResponse(async () => {
    const actor = await requireOrderSession(request);
    return Response.json(await readOrder((await params).id, actor), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}

export function PATCH(request: Request, { params }: Context) {
  return apiResponse(async () => {
    const actor = await requireStaff(request);
    return Response.json(
      await updateOrderStatus((await params).id, await readJsonObject(request), actor),
      { headers: { "Cache-Control": "no-store" } }
    );
  });
}

export function PUT(request: Request, context: Context) {
  return apiResponse(async () => {
    let body = await readJsonObject(request);

    // Nhat staff action payload ({ action: ... })
    if (typeof body.action === "string") {
      const actor = await requireStaff(request);
      return Response.json(
        await updateOrderStatus((await context.params).id, body, actor),
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Quoc OrderContext admin / cancel update ({ orderStatus, paymentStatus })
    const actor = await requireSession(request);
    if (actor.role === "customer") {
      if (body.orderStatus !== "cancelled") {
        throw new ApiError(403, "FORBIDDEN", "Chỉ quản trị viên được cập nhật trạng thái đơn hàng.");
      }
      body = { orderStatus: "cancelled" };
    }
    const { id } = await context.params;

    function checkAccess(order: Record<string, unknown>) {
      if (!canAccessStoreOrder(order, actor)) throw notFound("Không tìm thấy đơn hàng.");
      if (actor.role === "customer" && order.orderStatus !== "pending") {
        throw new ApiError(409, "CONFLICT", "Chỉ có thể hủy đơn hàng đang chờ xác nhận.");
      }
    }

    if (hasPostgresConfig()) {
      const pool = await ensurePostgresSchema();
      const { rows } = await pool.query(
        "SELECT * FROM store_orders WHERE id = $1 OR UPPER(code) = UPPER($1) LIMIT 1",
        [id]
      );
      if (rows[0]) {
        const existing = mapPgStoreOrderRow(rows[0]);
        checkAccess(existing);
        const orderStatus =
          typeof body.orderStatus === "string" ? body.orderStatus : existing.orderStatus;
        let paymentStatus = existing.paymentStatus;
        let paymentPaidAt = existing.paymentPaidAt;
        let paidAmount = existing.paidAmount;
        if (typeof body.orderStatus === "string") {
          if (body.orderStatus === "cancelled") {
            paymentStatus = existing.paymentStatus === "paid" ? "refunded" : "pending";
          } else if (body.orderStatus === "completed" || existing.paymentMethod !== "cod") {
            paymentStatus = "paid";
            if (!paymentPaidAt && body.orderStatus === "completed") {
              paymentPaidAt = new Date().toISOString();
              paidAmount = existing.total;
            }
          }
        }
        const updatedPayload = {
          ...existing,
          ...body,
          orderStatus,
          paymentStatus,
          paymentPaidAt,
          paidAmount,
          statusHistory:
            typeof body.orderStatus === "string"
              ? generateStatusHistory(body.orderStatus)
              : existing.statusHistory,
        };
        const updatedRes = await pool.query(
          `UPDATE store_orders
           SET order_status = $2, payment_status = $3, payload = $4::jsonb, updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [existing.id, String(orderStatus), String(paymentStatus), JSON.stringify(updatedPayload)]
        );
        return NextResponse.json({
          success: true,
          data: mapPgStoreOrderRow(updatedRes.rows[0]),
          source: "postgresql",
        });
      }
      throw notFound("Không tìm thấy đơn hàng.");
    }

    const list = await readLocalOrders();
    let updatedItem: Record<string, unknown> | null = null;
    const nextList = list.map((o) => {
      if (o.id === id || String(o.code || "").toUpperCase() === id.toUpperCase()) {
        checkAccess(o);
        const orderStatus =
          typeof body.orderStatus === "string" ? body.orderStatus : o.orderStatus;
        let paymentStatus = o.paymentStatus;
        if (typeof body.orderStatus === "string") {
          if (body.orderStatus === "cancelled") {
            paymentStatus = o.paymentStatus === "paid" ? "refunded" : "pending";
          } else if (body.orderStatus === "completed" || o.paymentMethod !== "cod") {
            paymentStatus = "paid";
          }
        }
        updatedItem = {
          ...o,
          ...body,
          orderStatus,
          paymentStatus,
          statusHistory:
            typeof body.orderStatus === "string"
              ? generateStatusHistory(body.orderStatus)
              : o.statusHistory,
        };
        return updatedItem;
      }
      return o;
    });

    if (!updatedItem) throw notFound("Không tìm thấy đơn hàng.");
    await writeLocalOrders(nextList);

    return NextResponse.json({
      success: true,
      data: updatedItem,
      source: "fallback_store",
    });
  });
}
