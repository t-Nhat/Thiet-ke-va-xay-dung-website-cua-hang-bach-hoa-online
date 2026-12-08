import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CheckoutPage from "@/components/commerce-nhat/CheckoutPage";
import { OrderReceipt } from "@/app/checkout/success/OrderReceipt";
import { GET as listOrders, POST as createOrder } from "@/app/api/orders/route";
import { GET as readOrder, PATCH as updateOrder } from "@/app/api/orders/[id]/route";
import { POST as startSession } from "@/app/api/orders/session/route";
import { POST as checkVoucher } from "@/app/api/vouchers/check/route";
import { DEFAULT_SEED_PRODUCTS } from "@/lib/db/schema";
import type { Order, PaymentMethod } from "@/types/order";
import { setupCommerceTestDatabase } from "./helpers/commerce-db";
import { CartProvider, useCart } from "@/context/CartContext";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
const auth = vi.hoisted(() => ({ isAuthenticated: true, isAdmin: false }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("next/dist/shared/lib/app-router-context.shared-runtime", async () => ({
  AppRouterContext: (await import("react")).createContext(navigation),
}));

const baseUrl = "http://localhost";
const product = DEFAULT_SEED_PRODUCTS.find((item) => item.id === "sp-hao-hao")!;
const shipping = { recipientName: "Nguyễn Thị Mai", phone: "0912345678", address: "10 Nguyễn Huệ" };
const orderBody = {
  items: [{ productId: "n-1", unit: "thung", quantity: 1, unitPrice: 1 }],
  shipping,
  paymentMethod: "COD",
  voucherCode: "NHUNGOC10",
  totalAmount: 1,
};

function orderRequest(method: string, userId?: string, role = "customer", body?: unknown, key?: string) {
  return new Request(`${baseUrl}/api/orders`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      ...(userId ? { "x-user-id": userId, "x-user-role": role } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
  });
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("Order APIs and checkout", () => {
  let cleanupDb: () => void | Promise<void>;

  beforeEach(async () => {
    ({ cleanup: cleanupDb } = await setupCommerceTestDatabase({ seed: true }));
    localStorage.clear();
    navigation.replace.mockClear();
    navigation.push.mockClear();
    auth.isAuthenticated = true;
  });

  afterEach(async () => {
    await cleanupDb?.();
    vi.unstubAllGlobals();
  });

  it("recalculates COD prices and discounts and protects reads and writes", async () => {
    const request = () => orderRequest("POST", "buyer-a", "customer", orderBody, "checkout-1234");
    const created = await createOrder(request());
    expect(created.status).toBe(201);
    const order: Order = await created.json();
    expect(order).toMatchObject({
      subtotal: 145000, discountAmount: 14500, shippingFee: 25000, totalAmount: 155500,
      paymentMethod: "COD", orderStatus: "PENDING", paymentStatus: "UNPAID",
      items: [{ productId: product.id, unit: "thung", unitPrice: 145000 }],
    });
    const repeat = await createOrder(request());
    expect(repeat.status).toBe(200);
    expect(await repeat.json()).toMatchObject({ id: order.id });
    expect(await (await listOrders(orderRequest("GET", "buyer-a"))).json()).toHaveLength(1);
    expect(await (await listOrders(orderRequest("GET", "buyer-b"))).json()).toEqual([]);
    expect((await readOrder(orderRequest("GET", "buyer-a"), params(order.orderCode))).status).toBe(200);
    expect((await readOrder(orderRequest("GET", "buyer-b"), params(order.id))).status).toBe(404);
    expect((await readOrder(orderRequest("GET"), params(order.id))).status).toBe(401);
    expect((await updateOrder(orderRequest("PATCH", "buyer-a", "customer", { action: "CONFIRM_PAYMENT" }), params(order.id))).status).toBe(403);
  });

  it("rejects an empty cart, invalid shipping and voucher errors without persisting orders", async () => {
    for (const body of [
      { ...orderBody, items: [] },
      { ...orderBody, shipping: { ...shipping, phone: "abc" } },
      { ...orderBody, voucherCode: "EXPIRED10" },
      { ...orderBody, voucherCode: "NHUNGOC50K" },
    ]) {
      const failed = await createOrder(orderRequest("POST", "buyer-a", "customer", body));
      expect(failed.status).toBe(400);
    }
    expect(await (await listOrders(orderRequest("GET", "buyer-a"))).json()).toEqual([]);
  });

  it.each(["COD", "BANK_TRANSFER"] as const)("submits %s from the checkout UI and renders the saved receipt", async (method: PaymentMethod) => {
    let savedOrder: Order | undefined;
    const http = vi.fn(async (path: string, options?: RequestInit) => {
      const headers = new Headers(options?.headers);
      headers.set("x-user-id", "buyer-a");
      const request = new Request(new URL(path, baseUrl), { ...options, headers });
      if (path === "/api/orders/session") {
        return startSession(request);
      }
      if (path === "/api/orders") {
        const response = await createOrder(request);
        if (response.ok) savedOrder = await response.clone().json();
        return response;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", http);
    localStorage.setItem("cart_items", JSON.stringify([{ product, quantity: 2 }]));
    const page = render(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText("Họ và tên người nhận"), { target: { value: shipping.recipientName } });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: shipping.phone } });
    fireEvent.change(screen.getByLabelText("Địa chỉ giao hàng"), { target: { value: shipping.address } });
    if (method === "BANK_TRANSFER") fireEvent.click(screen.getByLabelText("Chuyển khoản ngân hàng"));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đặt hàng" }));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledTimes(1));
    expect(savedOrder).toMatchObject({ paymentMethod: method, totalAmount: 35000 });
    page.unmount();
    const id = savedOrder!.id;
    const owner = new Request(`${baseUrl}/api/orders/${id}`, { headers: { "x-user-id": "buyer-a" } });
    const result = await readOrder(owner, params(id));
    expect(result.status).toBe(200);
    render(<OrderReceipt order={await result.json()} />);
    expect(screen.getByText("Đã tiếp nhận đơn hàng")).toBeVisible();
    if (method === "BANK_TRANSFER") {
      expect(savedOrder?.orderStatus).toBe("AWAITING_PAYMENT");
      expect(savedOrder?.paymentStatus).toBe("AWAITING_PAYMENT");
      expect(savedOrder?.bankTransferInfo).toMatchObject({
        amount: savedOrder?.totalAmount, transferContent: savedOrder?.orderCode,
      });
      expect(screen.getByRole("heading", { name: "Hướng dẫn chuyển khoản" })).toBeVisible();
      expect(screen.getByText(savedOrder!.bankTransferInfo!.accountNumber)).toBeVisible();
      const confirmed = await updateOrder(orderRequest("PATCH", "staff-a", "staff", { action: "CONFIRM_PAYMENT" }), params(id));
      expect(confirmed.status).toBe(200);
      expect(await confirmed.json()).toMatchObject({ paymentStatus: "PAID", orderStatus: "CONFIRMED" });
    } else {
      expect(screen.getByText(/khi nhận hàng\./)).toBeVisible();
      expect(screen.queryByText("Hướng dẫn chuyển khoản")).toBeNull();
    }
  });

  it("redirects a guest who adds a product and leaves the cart empty", async () => {
    auth.isAuthenticated = false;
    function CartControls() {
      const { addToCart, totalItems } = useCart();
      return <button onClick={() => addToCart(product)}>Giỏ hàng: {totalItems}</button>;
    }
    render(<CartProvider><CartControls /></CartProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Giỏ hàng: 0" }));
    expect(navigation.push).toHaveBeenCalledWith("/account/login?next=%2F");
    expect(screen.getByRole("button", { name: "Giỏ hàng: 0" })).toBeVisible();
  });

  it("rejects guest checkout for both order payloads and rejects an admin as buyer", async () => {
    const session = await startSession(new Request(baseUrl + "/api/orders/session", { method: "POST" }));
    expect(session.status).toBe(401);
    expect(session.headers.get("set-cookie")).toBeNull();
    expect((await createOrder(orderRequest("POST", undefined, "customer", orderBody))).status).toBe(401);
    expect((await createOrder(orderRequest("POST", undefined, "customer", { recipientInfo: {} }))).status).toBe(401);
    expect((await createOrder(orderRequest("POST", "admin-a", "admin", orderBody))).status).toBe(403);
  });

  it("shows an order API failure and keeps the cart available for retry", async () => {
    vi.stubGlobal("fetch", vi.fn(async (path: string) => path === "/api/orders/session"
      ? new Response(null, { status: 204 })
      : Response.json({ error: { message: "Sản phẩm đã hết hàng." } }, { status: 409 })));
    localStorage.setItem("cart_items", JSON.stringify([{ product, quantity: 1 }]));
    render(<CheckoutPage />);
    fireEvent.change(await screen.findByLabelText("Họ và tên người nhận"), { target: { value: shipping.recipientName } });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: shipping.phone } });
    fireEvent.change(screen.getByLabelText("Địa chỉ giao hàng"), { target: { value: shipping.address } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đặt hàng" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sản phẩm đã hết hàng.");
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Xác nhận đặt hàng" })).toBeEnabled();
    expect(JSON.parse(localStorage.getItem("cart_items")!)).toHaveLength(1);
  });

  it("previews valid, expired and ineligible voucher outcomes", async () => {
    for (const [code, status] of [["NHUNGOC10", "VALID"], ["EXPIRED10", "EXPIRED"], ["GIAM20K", "INELIGIBLE"]]) {
      const request = new Request(`${baseUrl}/api/vouchers/check`, {
        method: "POST",
        body: JSON.stringify({ code, items: [{ productId: product.id, quantity: 1, unitPrice: 5000 }] }),
      });
      const preview = await checkVoucher(request);
      expect(preview.status).toBe(200);
      expect(await preview.json()).toMatchObject({ code, status });
    }
  });
});
