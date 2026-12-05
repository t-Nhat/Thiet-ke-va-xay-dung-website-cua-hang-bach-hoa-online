import type { ProductUnitKey } from "./product";

export type PaymentMethod = "COD" | "BANK_TRANSFER";

export type OrderStatus =
  | "PENDING"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "SHIPPING"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus =
  | "UNPAID"
  | "AWAITING_PAYMENT"
  | "PAID"
  | "FAILED"
  | "REFUNDED";

export interface ShippingDetails {
  recipientName: string;
  phone: string;
  address: string;
  note?: string;
}

export interface CheckoutDraft {
  shipping: ShippingDetails;
  paymentMethod: PaymentMethod;
  voucherCode?: string;
}

export interface OrderItem {
  id?: string;
  orderId?: string;
  productId: string;
  productSlug: string;
  productName: string;
  productImage?: string;
  unit: ProductUnitKey;
  unitLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface BankTransferAccountInfo {
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountHolder: string;
  branch?: string;
}

export interface BankTransferInstruction extends BankTransferAccountInfo {
  orderCode: string;
  amount: number;
  transferContent: string;
  qrImageUrl?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  buyerId: string;
  shipping: ShippingDetails;
  paymentMethod: PaymentMethod;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  voucherCode: string | null;
  bankTransferInfo?: BankTransferInstruction;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderItemInput {
  productId: string;
  unit?: ProductUnitKey;
  quantity: number;
}

export interface CreateOrderRequest {
  items: CreateOrderItemInput[];
  shipping: ShippingDetails;
  paymentMethod: PaymentMethod;
  voucherCode?: string | null;
}

export interface UpdateOrderStatusRequest {
  action?: "CONFIRM_PAYMENT" | "UPDATE_STATUS";
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
  note?: string;
}
