import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { readOrder, updateOrderStatus } from "@/lib/orders/repository";
import { requireOrderSession } from "@/lib/orders/session";
import { connectToDatabase } from "@/lib/mongodb";
import OrderModel from "@/models/Order";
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
    const body = await readJsonObject(request);

    // Nhat staff action payload ({ action: ... })
    if (typeof body.action === "string") {
      const actor = await requireStaff(request);
      return Response.json(
        await updateOrderStatus((await context.params).id, body, actor),
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Quoc OrderContext admin / cancel update ({ orderStatus, paymentStatus })
    const { id } = await context.params;

    if (process.env.MONGODB_URI) {
      try {
        await connectToDatabase();
        type OrderDocRecord = {
          _id: { toString(): string };
          toObject(): object;
          paymentStatus?: string;
          paymentMethod?: string;
          paymentPaidAt?: Date | string | null;
          total?: number;
        };
        type OrderModelRepo = {
          findById(id: string): Promise<OrderDocRecord | null>;
          findOne(filter: Record<string, unknown>): Promise<OrderDocRecord | null>;
          findByIdAndUpdate(
            id: unknown,
            update: Record<string, unknown>,
            options: { new: boolean }
          ): Promise<OrderDocRecord | null>;
        };
        let existingOrder: OrderDocRecord | null = null;
        const OrderRepo = OrderModel as unknown as OrderModelRepo;
        if (mongoose.Types.ObjectId.isValid(id)) {
          existingOrder = await OrderRepo.findById(id);
        }
        if (!existingOrder) {
          existingOrder = await OrderRepo.findOne({ code: id.toUpperCase() });
        }
        if (existingOrder) {
          const updateData: Record<string, unknown> = { ...body };
          if (typeof body.orderStatus === "string") {
            updateData.statusHistory = generateStatusHistory(body.orderStatus);
            if (body.orderStatus === "cancelled") {
              updateData.paymentStatus =
                existingOrder.paymentStatus === "paid" ? "refunded" : "pending";
            } else if (
              body.orderStatus === "completed" ||
              existingOrder.paymentMethod !== "cod"
            ) {
              updateData.paymentStatus = "paid";
              if (!existingOrder.paymentPaidAt && body.orderStatus === "completed") {
                updateData.paymentPaidAt = new Date();
                updateData.paidAmount = existingOrder.total;
              }
            }
          }
          const updated = await OrderRepo.findByIdAndUpdate(
            existingOrder._id,
            updateData,
            { new: true }
          );
          if (updated) {
            return NextResponse.json({
              success: true,
              data: { id: updated._id.toString(), ...updated.toObject() },
            });
          }
        }
      } catch {}
    }

    const list = await readLocalOrders();
    let updatedItem: Record<string, unknown> | null = null;
    const nextList = list.map((o) => {
      if (o.id === id || String(o.code || "").toUpperCase() === id.toUpperCase()) {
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

    if (updatedItem) {
      await writeLocalOrders(nextList);
    }

    return NextResponse.json({
      success: true,
      data: updatedItem || { id, ...body },
      source: "fallback_store",
    });
  });
}
