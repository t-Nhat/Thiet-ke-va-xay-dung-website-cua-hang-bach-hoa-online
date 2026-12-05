import { apiResponse, invalidInput, readJsonObject } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/adapters/auth";
import { getVoucherAdapter } from "@/lib/adapters/voucher";
import { calculateShippingFee } from "@/lib/constants/order";
import type { VoucherCartLine } from "@/types/voucher";

export function POST(request: Request) {
  return apiResponse(async () => {
    const body = await readJsonObject(request);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!code || code.length > 64 || !Array.isArray(body.items) || body.items.length > 200) {
      throw invalidInput("Mã giảm giá hoặc giỏ hàng không hợp lệ.");
    }
    const items: VoucherCartLine[] = body.items.map((item) => {
      if (!item || typeof item.productId !== "string" || !item.productId ||
          !Number.isSafeInteger(item.quantity) || item.quantity <= 0 ||
          !Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0 ||
          !Number.isSafeInteger(item.quantity * item.unitPrice)) {
        throw invalidInput("Dòng giỏ hàng không hợp lệ.");
      }
      return {
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.quantity * item.unitPrice,
        unit: typeof item.unit === "string" ? item.unit : undefined,
        category: typeof item.category === "string" ? item.category : undefined,
      };
    });
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    if (!Number.isSafeInteger(subtotal)) throw invalidInput("Giá trị giỏ hàng vượt quá giới hạn.");
    const user = await getSessionFromRequest(request);
    return Response.json(await getVoucherAdapter().validateVoucher({
      code,
      subtotal,
      items,
      shippingFee: calculateShippingFee(subtotal),
      userId: user?.userId,
    }));
  });
}
