"use client";

import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import { useOrders } from "@/context/OrderContext";

export default function AdminOrdersPage() {
  const { orders, updateOrderStatus, cancelOrder } = useOrders();

  return (
    <AdminOrdersTab
      orders={orders}
      updateOrderStatus={updateOrderStatus}
      cancelOrder={cancelOrder}
    />
  );
}