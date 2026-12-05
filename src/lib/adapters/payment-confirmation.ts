import type { SessionUser } from "@/types/auth";
import type { Order, OrderStatus, PaymentStatus } from "@/types/order";

export class PaymentConfirmationAuthError extends Error {
  readonly statusCode = 403;
  readonly code = "PAYMENT_CONFIRMATION_FORBIDDEN";

  constructor(
    message = "Chỉ nhân viên hoặc quản trị viên mới có quyền xác nhận thanh toán."
  ) {
    super(message);
    this.name = "PaymentConfirmationAuthError";
    Object.setPrototypeOf(this, PaymentConfirmationAuthError.prototype);
  }
}

export class PaymentConfirmationTransitionError extends Error {
  readonly statusCode = 409;
  readonly code = "INVALID_PAYMENT_TRANSITION";

  constructor(message: string) {
    super(message);
    this.name = "PaymentConfirmationTransitionError";
    Object.setPrototypeOf(this, PaymentConfirmationTransitionError.prototype);
  }
}

export interface PaymentConfirmationOutcome {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
}

export interface AdminPaymentConfirmationAdapter {
  confirmOrderPayment(
    order: Order,
    actor: SessionUser
  ): PaymentConfirmationOutcome;
}

export class DefaultPaymentConfirmationAdapter
  implements AdminPaymentConfirmationAdapter
{
  confirmOrderPayment(
    order: Order,
    actor: SessionUser
  ): PaymentConfirmationOutcome {
    if (
      !actor ||
      (actor.role !== "admin" && actor.role !== "staff") ||
      typeof actor.userId !== "string" ||
      !actor.userId.trim()
    ) {
      throw new PaymentConfirmationAuthError();
    }

    if (order.orderStatus === "CANCELLED") {
      throw new PaymentConfirmationTransitionError(
        "Không thể xác nhận thanh toán cho đơn hàng đã hủy."
      );
    }

    if (order.paymentStatus === "PAID") {
      throw new PaymentConfirmationTransitionError(
        "Đơn hàng này đã được xác nhận thanh toán trước đó."
      );
    }

    if (order.paymentStatus === "REFUNDED") {
      throw new PaymentConfirmationTransitionError(
        "Không thể xác nhận thanh toán cho đơn hàng đã hoàn tiền."
      );
    }

    const nextOrderStatus: OrderStatus =
      order.orderStatus === "AWAITING_PAYMENT" ||
      order.orderStatus === "PENDING"
        ? "CONFIRMED"
        : order.orderStatus;

    return {
      orderStatus: nextOrderStatus,
      paymentStatus: "PAID",
    };
  }
}

interface PaymentConfirmationGlobalState {
  adapter: AdminPaymentConfirmationAdapter;
}

const PAYMENT_CONFIRMATION_GLOBAL_SYMBOL = Symbol.for(
  "__bachhoanhungoc_payment_confirmation_adapter__"
);

function getPaymentConfirmationState(): PaymentConfirmationGlobalState {
  const globalStore = globalThis as Record<
    symbol,
    PaymentConfirmationGlobalState | undefined
  >;
  let state = globalStore[PAYMENT_CONFIRMATION_GLOBAL_SYMBOL];
  if (!state) {
    state = { adapter: new DefaultPaymentConfirmationAdapter() };
    globalStore[PAYMENT_CONFIRMATION_GLOBAL_SYMBOL] = state;
  }
  return state;
}

export function getPaymentConfirmationAdapter(): AdminPaymentConfirmationAdapter {
  return getPaymentConfirmationState().adapter;
}

export function setPaymentConfirmationAdapter(
  adapter: AdminPaymentConfirmationAdapter
): void {
  getPaymentConfirmationState().adapter = adapter;
}

export function setPaymentConfirmationAdapterForTest(
  adapter: AdminPaymentConfirmationAdapter
): void {
  getPaymentConfirmationState().adapter = adapter;
}

export function resetPaymentConfirmationAdapterForTest(): void {
  getPaymentConfirmationState().adapter =
    new DefaultPaymentConfirmationAdapter();
}

export function confirmOrderPayment(
  order: Order,
  actor: SessionUser
): PaymentConfirmationOutcome {
  return getPaymentConfirmationAdapter().confirmOrderPayment(order, actor);
}
