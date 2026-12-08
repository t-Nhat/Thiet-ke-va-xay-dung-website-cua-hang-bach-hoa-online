"use client";

import { usePathname } from "next/navigation";
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const DEFAULT_USERS = [
  {
    id: "usr-admin",
    name: "Quản Trị Viên Bách Hóa Online",
    email: "admin@bachhoanhungoc.com",
    phone: "0909123456",
    role: "admin",
    address: "Cửa Hàng Bách Hóa Online, TP. Mỹ Tho, Tiền Giang",
    addresses: [
      {
        id: "addr-admin-1",
        label: "Cửa hàng chính",
        recipientName: "Quản Trị Viên Bách Hóa Online",
        phone: "0909123456",
        address: "Cửa Hàng Bách Hóa Online, TP. Mỹ Tho, Tiền Giang",
        isDefault: true,
      },
    ],
    memberLevel: "Kim Cương (Quản trị)",
    points: 9999,
    authProvider: "email",
    accountStatus: "active",
    createdAt: "2026-01-01T08:00:00.000Z",
  },
  {
    id: "usr-customer",
    name: "Nguyễn Văn Tuấn",
    email: "khachhang@bachhoanhungoc.com",
    phone: "0908123456",
    role: "customer",
    address: "125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang",
    addresses: [
      {
        id: "addr-cust-1",
        label: "Nhà riêng",
        recipientName: "Nguyễn Văn Tuấn",
        phone: "0908123456",
        address: "125 Hùng Vương, Phường 2, TP. Mỹ Tho, Tiền Giang",
        isDefault: true,
      },
    ],
    memberLevel: "Thành viên Thân Thiết",
    points: 450,
    authProvider: "email",
    accountStatus: "active",
    createdAt: "2026-03-15T10:30:00.000Z",
  },
];

function computeMemberLevel(points, role) {
  if (role === "admin") return "Kim Cương (Quản trị)";
  if (points >= 2000) return "Kim Cương";
  if (points >= 1000) return "Vàng";
  if (points >= 500) return "Bạc";
  if (points >= 100) return "Thành viên Thân Thiết";
  return "Thành viên Mới";
}

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const pathname = usePathname();
  const [serverAdmin, setServerAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [usersList, setUsersList] = useState(DEFAULT_USERS);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        const user = payload.user;
        setServerAdmin(user?.role === "ADMIN");
        setCurrentUser((previous) =>
          user
            ? { ...(previous?.id === user.id ? previous : {}), ...user, role: user.role.toLowerCase() }
            : null,
        );
      })
      .catch(() => {
        if (active) setServerAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedUsers = localStorage.getItem("bachhoanhungoc_users");
        if (!savedUsers) {
          localStorage.setItem("bachhoanhungoc_users", JSON.stringify(DEFAULT_USERS));
          setUsersList(DEFAULT_USERS);
        } else {
          const parsed = JSON.parse(savedUsers);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const hasAdmin = parsed.some(
              (user) =>
                user.role === "admin" ||
                user.email?.toLowerCase() === "admin@bachhoanhungoc.com"
            );
            const restored = hasAdmin ? parsed : [DEFAULT_USERS[0], ...parsed];
            if (!hasAdmin) {
              localStorage.setItem("bachhoanhungoc_users", JSON.stringify(restored));
            }
            setUsersList(restored);
          }
        }
        localStorage.removeItem("bachhoanhungoc_active_user");
      } catch (e) {
        console.error("Auth init error:", e);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const persistUsers = (updatedUsers) => {
    setUsersList(updatedUsers);
    try {
      localStorage.setItem("bachhoanhungoc_users", JSON.stringify(updatedUsers));
    } catch { }
  };

  const login = async (email, password) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const user = json.data;
        setServerAdmin(user.role === "admin");
        setCurrentUser(user);
        return { success: true, message: json.message, data: user };
      }
      return { success: false, message: json.message || "Không thể đăng nhập." };
    } catch {
      return { success: false, message: "Không thể kết nối máy chủ để đăng nhập." };
    }
  };

  const register = async (data) => {
    const normalizedEmail = data.email.trim().toLowerCase();

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (res.ok && json.success && json.data) {
        const safeUser = {
          authProvider: "email",
          accountStatus: "active",
          createdAt: new Date().toISOString(),
          ...json.data,
        };
        setServerAdmin(false);
        setCurrentUser(safeUser);

        try {
          const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
          const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
          if (!users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
            persistUsers([...users, safeUser]);
          }
        } catch { }

        return {
          success: true,
          message: json.message || "Tạo tài khoản thành công! Tặng bạn 50 điểm tích lũy thành viên.",
        };
      }

      return { success: false, message: json.message || "Không thể đăng ký." };
    } catch {
      return { success: false, message: "Không thể kết nối máy chủ để đăng ký." };
    }
  };

  const updateProfile = async (updateData) => {
    try {
      const updatedUser = { ...currentUser, ...updateData };
      setCurrentUser(updatedUser);

      const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
      const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
      const updatedUsers = users.map((u) =>
        u.id === currentUser?.id || u.email?.toLowerCase() === currentUser?.email?.toLowerCase()
          ? { ...u, ...updateData }
          : u
      );
      persistUsers(updatedUsers);

      await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: currentUser?.id,
          email: currentUser?.email,
          ...updateData,
        }),
      });

      return { success: true, message: "Cập nhật hồ sơ thành công!" };
    } catch (e) {
      console.warn("Error updating profile in PostgreSQL:", e);
      return { success: true, message: "Đã cập nhật hồ sơ (chế độ lưu trữ thiết bị)!" };
    }
  };

  const logPointsTransaction = (userId, points, reason, balance) => {
    try {
      const historyKey = `bachhoanhungoc_points_history_${userId}`;
      const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
      history.unshift({
        id: `pt-${Date.now()}`,
        points,
        reason,
        date: new Date().toISOString(),
        balance,
      });
      localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 50)));
    } catch { }
  };

  const addPoints = useCallback(
    (points, reason = "Tích điểm đơn hàng") => {
      if (!currentUser || points <= 0) return;
      const newPoints = (currentUser.points || 0) + points;
      const memberLevel = computeMemberLevel(newPoints, currentUser.role);

      const updatedUser = { ...currentUser, points: newPoints, memberLevel };
      setCurrentUser(updatedUser);

      try {
        const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
        const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
        const updatedUsers = users.map((u) =>
          u.email?.toLowerCase() === currentUser.email?.toLowerCase() || u.id === currentUser.id
            ? { ...u, points: newPoints, memberLevel }
            : u
        );
        persistUsers(updatedUsers);
      } catch { }

      logPointsTransaction(currentUser.id, points, reason, newPoints);
      return newPoints;
    },
    [currentUser]
  );

  const awardOrderPoints = useCallback(
    ({ email, phone, points, orderCode }) => {
      if (!points || points <= 0) return null;
      const cleanEmail = email?.trim().toLowerCase();
      const cleanPhone = phone?.replace(/\s+/g, "");

      let savedUsersStr = null;
      try {
        savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
      } catch { }
      const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];

      let matchedUser = users.find(
        (u) =>
          (cleanEmail && u.email?.toLowerCase() === cleanEmail) ||
          (cleanPhone && u.phone?.replace(/\s+/g, "") === cleanPhone)
      );

      if (!matchedUser && currentUser) {
        matchedUser = users.find((u) => u.id === currentUser.id) || currentUser;
      }

      if (!matchedUser) return null;

      const newPoints = (matchedUser.points || 0) + points;
      const memberLevel = computeMemberLevel(newPoints, matchedUser.role);
      const reason = `Hoàn thành đơn hàng #${orderCode}`;

      const updatedUsers = users.map((u) =>
        u.id === matchedUser.id || u.email?.toLowerCase() === matchedUser.email?.toLowerCase()
          ? { ...u, points: newPoints, memberLevel }
          : u
      );
      persistUsers(updatedUsers);
      logPointsTransaction(matchedUser.id, points, reason, newPoints);

      if (
        currentUser &&
        (currentUser.id === matchedUser.id ||
          currentUser.email?.toLowerCase() === matchedUser.email?.toLowerCase())
      ) {
        const updatedActive = { ...currentUser, points: newPoints, memberLevel };
        setCurrentUser(updatedActive);
      }

      try {
        fetch("/api/auth/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: matchedUser.id,
            email: matchedUser.email,
            points: newPoints,
            memberLevel,
          }),
        }).catch(() => { });
      } catch { }

      return { userName: matchedUser.name, pointsAdded: points, newPoints, memberLevel };
    },
    [currentUser]
  );

  const adjustUserPoints = (userId, deltaPoints, reason = "Điều chỉnh điểm CRM từ Admin") => {
    const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
    const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
    let targetUser = null;

    const updatedUsers = users.map((u) => {
      if (u.id === userId) {
        const newPoints = Math.max(0, (u.points || 0) + deltaPoints);
        const memberLevel = computeMemberLevel(newPoints, u.role);
        targetUser = { ...u, points: newPoints, memberLevel };
        return targetUser;
      }
      return u;
    });

    if (!targetUser) return;
    persistUsers(updatedUsers);
    logPointsTransaction(targetUser.id, deltaPoints, reason, targetUser.points);

    if (currentUser && currentUser.id === targetUser.id) {
      const updatedActive = {
        ...currentUser,
        points: targetUser.points,
        memberLevel: targetUser.memberLevel,
      };
      setCurrentUser(updatedActive);
    }
  };

  const toggleUserStatus = (userId) => {
    const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
    const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
    const updatedUsers = users.map((u) => {
      if (u.id === userId && u.role !== "admin") {
        return {
          ...u,
          accountStatus: u.accountStatus === "locked" ? "active" : "locked",
        };
      }
      return u;
    });
    persistUsers(updatedUsers);
  };

  const getPointsHistory = (userId = null) => {
    const targetId = userId || currentUser?.id;
    if (!targetId) return [];
    try {
      const historyKey = `bachhoanhungoc_points_history_${targetId}`;
      return JSON.parse(localStorage.getItem(historyKey) || "[]");
    } catch {
      return [];
    }
  };

  const logout = async () => {
    try {
      const res = await fetch("/api/auth/session", { method: "DELETE" });
      if (!res.ok) return false;
      setServerAdmin(false);
      setCurrentUser(null);
      return true;
    } catch {
      return false;
    }
  };

  const isAuthenticated = !!currentUser;
  const isAdmin = serverAdmin;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        usersList,
        isAuthenticated,
        isAdmin,
        login,
        register,
        updateProfile,
        logout,
        addPoints,
        awardOrderPoints,
        adjustUserPoints,
        toggleUserStatus,
        getPointsHistory,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

const FALLBACK_AUTH_CONTEXT = {
  currentUser: null,
  users: [],
  isAuthenticated: false,
  isAdmin: false,
  isHydrated: false,
  register: () => ({ ok: false, message: "AuthProvider chưa sẵn sàng" }),
  login: () => ({ ok: false, message: "AuthProvider chưa sẵn sàng" }),
  logout: () => { },
  addPoints: () => { },
  awardOrderPoints: () => { },
  adjustUserPoints: () => { },
  toggleUserStatus: () => { },
  getPointsHistory: () => [],
};

export function useAuth() {
  const context = useContext(AuthContext);
  return context ?? FALLBACK_AUTH_CONTEXT;
}
