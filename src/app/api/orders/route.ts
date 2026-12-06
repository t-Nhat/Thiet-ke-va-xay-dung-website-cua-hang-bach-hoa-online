import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiResponse, readJsonObject, requireStaff } from "@/lib/api/http";
import { createOrder, listOrders } from "@/lib/orders/repository";
import { requireOrderSession } from "@/lib/orders/session";
import { connectToDatabase } from "@/lib/mongodb";
import OrderModel from "@/models/Order";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";

const ORDERS_FILE = path.join(process.cwd(), ".data", "orders.json");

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

export function GET(request: Request) {
  return apiResponse(async () => {
    const { searchParams } = new URL(request.url);
    const isClientMode =
      searchParams.get("client") === "1" ||
      Boolean(searchParams.get("code")) ||
      Boolean(searchParams.get("phone"));

    // Quoc storefront / OrderContext / Order-tracking read flow (MongoDB or JSON fallback)
    if (isClientMode && !request.headers.get("x-user-id")) {
      const code = searchParams.get("code");
      const phone = searchParams.get("phone");

      if (process.env.MONGODB_URI) {
        try {
          await connectToDatabase();
          const filter: Record<string, unknown> = {};
          if (code) filter.code = code.trim().toUpperCase();
          if (phone) {
            filter.$or = [
              { "recipientInfo.recipientPhone": { $regex: phone, $options: "i" } },
              { "recipientInfo.senderPhone": { $regex: phone, $options: "i" } },
            ];
          }
          type OrderDocLike = { _id: { toString(): string }; toObject(): object };
          type OrderFindRepo = {
            find(filter: Record<string, unknown>): {
              sort(sort: Record<string, number>): Promise<OrderDocLike[]>;
            };
          };
          const docs = await (OrderModel as unknown as OrderFindRepo).find(filter).sort({ createdAt: -1 });
          if (docs.length > 0 || code || phone) {
            return NextResponse.json({
              data: docs.map((o) => ({ id: o._id.toString(), ...o.toObject() })),
              source: "mongodb",
            });
          }
          return NextResponse.json({ data: INITIAL_GROCERY_ORDERS, source: "fallback_defaults" });
        } catch {}
      }

      let local = await readLocalOrders();
      if (code) {
        local = local.filter((o) => String(o.code || "").toUpperCase() === code.trim().toUpperCase());
      }
      if (phone) {
        const cleanPhone = phone.replace(/\D/g, "");
        local = local.filter((o) => {
          const info = (o.recipientInfo || {}) as {
            recipientPhone?: unknown;
            senderPhone?: unknown;
          };
          return (
            String(info.recipientPhone || "").includes(cleanPhone) ||
            String(info.senderPhone || "").includes(cleanPhone)
          );
        });
      }
      return NextResponse.json({ data: local, source: "fallback_store" });
    }

    // Nhat PG Orders API flow (strict session / staff auth)
    const all = searchParams.get("all") === "true";
    const actor = await (all ? requireStaff(request) : requireOrderSession(request));
    return Response.json(await listOrders(actor, all), { headers: { "Cache-Control": "no-store" } });
  });
}

export function POST(request: Request) {
  return apiResponse(async () => {
    const body = await readJsonObject(request);

    // Quoc 2-Step QR Checkout order flow
    if (body && typeof body.recipientInfo === "object" && body.recipientInfo !== null) {
      const randomCodeNum = Math.floor(1000 + Math.random() * 9000);
      const code = (typeof body.code === "string" && body.code) || `TAPHOA-${randomCodeNum}`;

      if (process.env.MONGODB_URI) {
        try {
          await connectToDatabase();
          const newOrder = await OrderModel.create({ ...body, code });
          return NextResponse.json({
            success: true,
            data: { id: newOrder._id.toString(), ...newOrder.toObject() },
            source: "mongodb",
          });
        } catch {}
      }

      const existing = await readLocalOrders();
      const created = {
        ...body,
        id: (typeof body.id === "string" && body.id) || `ord-${Date.now()}`,
        code,
        createdAt: body.createdAt || new Date().toISOString(),
      };
      await writeLocalOrders([created, ...existing]);
      return NextResponse.json({ success: true, data: created, source: "fallback_store" }, { status: 201 });
    }

    // Nhat PG Orders API flow
    const actor = await requireOrderSession(request);
    const result = await createOrder(body, actor, request.headers.get("Idempotency-Key"));
    return Response.json(result.order, {
      status: result.replayed ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  });
}
