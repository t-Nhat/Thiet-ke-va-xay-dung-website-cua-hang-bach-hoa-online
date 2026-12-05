import type { ShippingDetails } from "./order";

type ShippingField = keyof ShippingDetails;

export function shippingError(details: ShippingDetails): string | undefined {
  if (details.recipientName.trim().length < 2 || details.recipientName.length > 120) {
    return "Nhập họ tên người nhận từ 2 đến 120 ký tự.";
  }
  if (!/^\+?[0-9]{9,15}$/.test(details.phone.replace(/[\s().-]/g, ""))) {
    return "Nhập số điện thoại giao hàng hợp lệ.";
  }
  if (details.address.trim().length < 5 || details.address.length > 500) {
    return "Nhập địa chỉ giao hàng từ 5 đến 500 ký tự.";
  }
  if ((details.note?.length ?? 0) > 500) return "Ghi chú tối đa 500 ký tự.";
}

export const shippingFields = [
  ["recipientName", "Họ và tên người nhận", 120, "name"],
  ["phone", "Số điện thoại", 25, "tel"],
  ["address", "Địa chỉ giao hàng", 500, "street-address"],
] as const satisfies readonly (readonly [ShippingField, string, number, string])[];
