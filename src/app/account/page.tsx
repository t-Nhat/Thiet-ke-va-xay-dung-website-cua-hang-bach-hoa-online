import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import AccountView from "./AccountView";
import CrmAccountPage from "@/components/account/CrmAccountPage";

export const dynamic = "force-dynamic";

const statuses: Record<string, string> = {
  PENDING: "Chờ xác nhận",
  SHIPPING: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};
const dateFormat = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/account/login");
  const { tab } = await searchParams;
  const activeTab = tab === "orders" || tab === "addresses" ? tab : "profile";

  if (process.env.DATABASE_URL) {
    try {
      const orders = await db.order.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          code: true,
          createdAt: true,
          total: true,
          status: true,
          paymentMethod: true,
          paymentStatus: true,
          items: { select: { productName: true, quantity: true } },
        },
      });
      return (
        <AccountView
          activeTab={activeTab}
          profile={{
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            address: user.address ?? "",
            birthDate: user.birthDate?.toISOString().slice(0, 10) ?? "",
          }}
          orders={orders.map((order) => ({
            id: order.id,
            code: order.code,
            createdAt: order.createdAt.toISOString(),
            date: dateFormat.format(order.createdAt),
            total: currency.format(order.total),
            status: statuses[order.status] ?? order.status,
            method: order.paymentMethod === "COD" ? "COD" : "Chuyển khoản",
            payment: order.paymentStatus === "PAID" ? "Đã thanh toán" : "Chờ thanh toán",
            items: order.items.map((item) => item.productName + " × " + item.quantity).join(", "),
          }))}
        />
      );
    } catch (e) {
      console.warn("AccountPage Prisma fallback to CRM view:", e);
    }
  }

  return <CrmAccountPage />;
}
