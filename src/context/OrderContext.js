"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { INITIAL_GROCERY_ORDERS } from "@/data/groceryData";

const OrderContext = createContext(undefined);

function generateStatusHistory(currentStatus, customTime) {
  const timeNow =
    customTime ||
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
        description: "Đơn hàng đã được hủy và hoàn trả số lượng sản phẩm vào tồn kho.",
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

export function OrderProvider({ children }) {
  const [orders, setOrders] = useState(INITIAL_GROCERY_ORDERS);

  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/orders?client=1");
      if (res.ok) {
        const json = await res.json();
        if (json.source === "postgresql" && Array.isArray(json.data) && json.data.length > 0) {
          setOrders(json.data);
          try {
            localStorage.setItem("bachhoanhungoc_orders", JSON.stringify(json.data));
          } catch (e) {}
          return;
        }
      }
    } catch (e) {
      console.warn("API /api/orders unreachable, fallback to localStorage:", e);
    }

    try {
      const saved = localStorage.getItem("bachhoanhungoc_orders");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOrders(parsed);
          return;
        }
      }
      localStorage.setItem("bachhoanhungoc_orders", JSON.stringify(INITIAL_GROCERY_ORDERS));
    } catch (e) {}
  };

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchOrders();
    });
    return () => {
      active = false;
    };
  }, []);

  const saveOrders = (updatedOrders) => {
    setOrders(updatedOrders);
    try {
      localStorage.setItem("bachhoanhungoc_orders", JSON.stringify(updatedOrders));
    } catch (e) {
      console.error("Failed to save orders:", e);
    }
  };

  const adjustLocalInventory = (items, direction = -1) => {
    if (!items || !Array.isArray(items)) return;
    try {
      const savedProducts = JSON.parse(localStorage.getItem("bachhoanhungoc_products") || "[]");
      if (savedProducts.length > 0) {
        const updatedProducts = savedProducts.map((p) => {
          const orderItem = items.find(
            (item) =>
              (item.product?.id && String(item.product.id) === String(p.id)) ||
              (item.product?._id && String(item.product._id) === String(p._id))
          );
          if (orderItem) {
            const qty = orderItem.quantity || 1;
            const nextStock = Math.max(0, (p.stock || 0) + direction * qty);
            const nextSold = Math.max(0, (p.soldCount || 0) - direction * qty);
            return { ...p, stock: nextStock, soldCount: nextSold };
          }
          return p;
        });
        localStorage.setItem("bachhoanhungoc_products", JSON.stringify(updatedProducts));
        window.dispatchEvent(new CustomEvent("bachhoanhungoc_products_updated"));
      }
    } catch (e) {
      console.warn("Error adjusting stock:", e);
    }
  };

  const createOrder = async (data) => {
    const randomCodeNum = Math.floor(1000 + Math.random() * 9000);
    const code = `TAPHOA-${randomCodeNum}`;
    const id = `ord-${Date.now()}`;
    const createdAt = new Date().toISOString();
    const statusHistory = generateStatusHistory("pending");

    const newOrder = {
      ...data,
      id,
      code,
      createdAt,
      statusHistory,
      orderStatus: "pending",
      pointsEarned: 0,
      pointsAwarded: false,
    };

    const updated = [newOrder, ...orders];
    saveOrders(updated);

    // FR06: Trừ tồn kho & tăng lượt bán khi đặt hàng
    adjustLocalInventory(data.items, -1);

    // Sync to PostgreSQL
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newOrder),
      });
      if (res.ok) {
        const json = await res.json();
        const remoteId = json.data?.id || json.id;
        if (remoteId && remoteId !== newOrder.id) {
          const syncedOrders = [
            { ...newOrder, id: String(remoteId) },
            ...orders.filter((o) => o.code !== code),
          ];
          saveOrders(syncedOrders);
        }
      }
    } catch (e) {
      console.warn("Error syncing new order with PostgreSQL:", e);
    }

    return newOrder;
  };

  const updateOrderStatus = async (orderId, status) => {
    const targetOrder = orders.find(
      (o) => o.id === orderId || o.code === orderId || o._id === orderId
    );
    if (!targetOrder) return;

    // Prevent double-awarding CRM points if order already awarded points
    let pointsToAdd = 0;
    const shouldAwardPoints =
      status === "completed" && !targetOrder.pointsAwarded && targetOrder.total > 0;
    if (shouldAwardPoints) {
      pointsToAdd = Math.floor(targetOrder.total / 1000); // 1 điểm / 1.000₫
    }

    const updated = orders.map((ord) => {
      if (ord.id === orderId || ord.code === orderId || ord._id === orderId) {
        const newHistory = generateStatusHistory(status);
        let nextPaymentStatus = ord.paymentStatus;
        if (status === "cancelled") {
          nextPaymentStatus = ord.paymentStatus === "paid" ? "refunded" : "pending";
        } else if (status === "completed") {
          nextPaymentStatus = "paid";
        }

        return {
          ...ord,
          orderStatus: status,
          paymentStatus: nextPaymentStatus,
          paymentPaidAt:
            status === "completed" && !ord.paymentPaidAt
              ? new Date().toISOString()
              : ord.paymentPaidAt,
          paidAmount: status === "completed" && !ord.paidAmount ? ord.total : ord.paidAmount,
          pointsAwarded: shouldAwardPoints ? true : ord.pointsAwarded,
          pointsEarned: shouldAwardPoints ? pointsToAdd : ord.pointsEarned || 0,
          statusHistory: newHistory,
        };
      }
      return ord;
    });
    saveOrders(updated);

    // FR09: CRM cộng điểm khi đơn hoàn thành
    if (shouldAwardPoints && pointsToAdd > 0) {
      window.dispatchEvent(
        new CustomEvent("bachhoanhungoc_crm_points", {
          detail: {
            points: pointsToAdd,
            orderCode: targetOrder.code,
            total: targetOrder.total,
            customerEmail: targetOrder.recipientInfo?.senderEmail,
            customerPhone: targetOrder.recipientInfo?.recipientPhone,
          },
        })
      );
    }

    // Sync to PostgreSQL
    try {
      await fetch(`/api/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: status,
          ...(shouldAwardPoints ? { pointsAwarded: true, pointsEarned: pointsToAdd } : {}),
        }),
      });
    } catch (e) {
      console.warn("Error syncing order status with PostgreSQL:", e);
    }
  };

  /**
   * Cancel an order. Only pending orders can be cancelled.
   * Restores stock and refunds payment status if already paid online.
   */
  const cancelOrder = async (orderId) => {
    const target = orders.find(
      (o) => o.id === orderId || o.code === orderId || o._id === orderId
    );
    if (!target) return false;
    if (target.orderStatus !== "pending") return false;

    // Restore stock
    adjustLocalInventory(target.items, 1);

    const updated = orders.map((ord) => {
      if (ord.id === orderId || ord.code === orderId || ord._id === orderId) {
        return {
          ...ord,
          orderStatus: "cancelled",
          paymentStatus: ord.paymentStatus === "paid" ? "refunded" : "pending",
          statusHistory: generateStatusHistory("cancelled"),
        };
      }
      return ord;
    });
    saveOrders(updated);

    try {
      await fetch(`/api/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: "cancelled" }),
      });
    } catch (e) {}

    return true;
  };

  const getOrderById = (orderIdOrCode) => {
    const clean = orderIdOrCode.trim().toLowerCase();
    return orders.find(
      (o) =>
        o.id?.toLowerCase() === clean ||
        o.code?.toLowerCase() === clean ||
        o._id?.toString()?.toLowerCase() === clean
    );
  };

  const trackOrder = (code, phone) => {
    const cleanCode = code.trim().toLowerCase().replace("#", "");
    return orders.find((o) => {
      const matchCode = o.code?.toLowerCase().replace("#", "") === cleanCode;
      if (!phone || !phone.trim()) return matchCode;
      const cleanPhone = phone.trim().replace(/\s+/g, "");
      const matchSenderPhone = o.recipientInfo?.senderPhone?.replace(/\s+/g, "").includes(cleanPhone);
      const matchRecipientPhone = o.recipientInfo?.recipientPhone?.replace(/\s+/g, "").includes(cleanPhone);
      return matchCode && (matchSenderPhone || matchRecipientPhone);
    });
  };

  const resetOrders = async () => {
    saveOrders(INITIAL_GROCERY_ORDERS);
    try {
      await fetch("/api/seed", { method: "POST" });
    } catch (e) {}
  };

  // Compute Revenue Stats for Admin Report
  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.orderStatus !== "cancelled");
    const totalRevenue = validOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const totalDiscount = validOrders.reduce((sum, o) => sum + (o.discount || 0), 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayRevenue = validOrders
      .filter((o) => o.createdAt && o.createdAt.slice(0, 10) === todayStr)
      .reduce((sum, o) => sum + (o.total || 0), 0);

    const pendingCount = orders.filter((o) => o.orderStatus === "pending").length;
    const preparingCount = orders.filter((o) => o.orderStatus === "preparing" || o.orderStatus === "photo_sent").length;
    const deliveringCount = orders.filter((o) => o.orderStatus === "delivering").length;
    const completedCount = orders.filter((o) => o.orderStatus === "completed").length;
    const cancelledCount = orders.filter((o) => o.orderStatus === "cancelled").length;

    const averageOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

    // 7 days chart data
    const chartData7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateString = d.toISOString().slice(0, 10);
      const displayDate = `${d.getDate()}/${d.getMonth() + 1}`;
      const dayOrders = validOrders.filter((o) => o.createdAt && o.createdAt.slice(0, 10) === dateString);
      const dayRev = dayOrders.reduce((acc, o) => acc + (o.total || 0), 0);
      chartData7Days.push({
        date: displayDate,
        revenue: dayRev,
        ordersCount: dayOrders.length,
      });
    }

    // Top selling grocery products calculation
    const salesMap = new Map();
    validOrders.forEach((o) => {
      o.items?.forEach((item) => {
        if (!item.product) return;
        const prodId = item.product.id || item.product._id || item.product.name;
        const existing = salesMap.get(prodId) || {
          id: prodId,
          name: item.product.name,
          image: item.product.image,
          category: item.product.category,
          unit: item.product.unit,
          sold: 0,
          revenue: 0,
        };
        existing.sold += item.quantity || 1;
        existing.revenue += (item.quantity || 1) * (item.product.price || 0);
        salesMap.set(prodId, existing);
      });
    });

    const topSellingProducts = Array.from(salesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      totalRevenue,
      todayRevenue,
      totalDiscount,
      totalOrdersCount: orders.length,
      validOrdersCount: validOrders.length,
      pendingCount,
      preparingCount,
      deliveringCount,
      completedCount,
      cancelledCount,
      averageOrderValue,
      chartData7Days,
      topSellingProducts,
    };
  }, [orders]);

  return (
    <OrderContext.Provider
      value={{
        orders,
        createOrder,
        updateOrderStatus,
        cancelOrder,
        getOrderById,
        trackOrder,
        stats,
        resetOrders,
        refreshOrders: fetchOrders,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error("useOrders must be used within an OrderProvider");
  }
  return context;
}
