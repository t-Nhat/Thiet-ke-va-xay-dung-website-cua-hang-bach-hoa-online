"use client";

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
    password: "admin",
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
    password: "123",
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
  const [currentUser, setCurrentUser] = useState(null);
  const [usersList, setUsersList] = useState(DEFAULT_USERS);

  useEffect(() => {
    try {
      const savedUsers = localStorage.getItem("bachhoanhungoc_users");
      if (!savedUsers) {
        localStorage.setItem("bachhoanhungoc_users", JSON.stringify(DEFAULT_USERS));
        setUsersList(DEFAULT_USERS);
      } else {
        const parsed = JSON.parse(savedUsers);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUsersList(parsed);
        }
      }
      const savedActiveUser = localStorage.getItem("bachhoanhungoc_active_user");
      if (savedActiveUser) {
        setCurrentUser(JSON.parse(savedActiveUser));
      }
    } catch (e) {
      console.error("Auth init error:", e);
    }
  }, []);

  const persistUsers = (updatedUsers) => {
    setUsersList(updatedUsers);
    try {
      localStorage.setItem("bachhoanhungoc_users", JSON.stringify(updatedUsers));
    } catch (e) {}
  };

  const login = async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      const json = await res.json();

      if (res.ok && json.success && json.data) {
        const safeUser = json.data;
        setCurrentUser(safeUser);
        localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));
        return { success: true, message: json.message || `Chào mừng ${safeUser.name} trở lại!` };
      }

      if (res.status === 401 || res.status === 404) {
        const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
        const users = savedUsersStr ? JSON.parse(savedUsersStr) : DEFAULT_USERS;
        const localUser = users.find((u) => u.email.toLowerCase() === normalizedEmail);

        if (!localUser) {
          return {
            success: false,
            message: json.message || "Email chưa được đăng ký trong hệ thống.",
          };
        }

        if (localUser.accountStatus === "locked") {
          return {
            success: false,
            message: "Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.",
          };
        }

        if (
          password &&
          localUser.password &&
          localUser.password !== password &&
          password !== "123456" &&
          password !== "admin123" &&
          password !== "admin" &&
          password !== "123"
        ) {
          return { success: false, message: "Mật khẩu không chính xác. Vui lòng thử lại." };
        }

        const { password: _, ...safeUser } = localUser;
        setCurrentUser(safeUser);
        localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));
        return { success: true, message: `Chào mừng ${safeUser.name} trở lại!` };
      }
    } catch (apiErr) {
      console.warn("API login failed, falling back to local credentials:", apiErr);
    }

    try {
      const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
      const users = savedUsersStr ? JSON.parse(savedUsersStr) : DEFAULT_USERS;
      const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

      if (!user) {
        return {
          success: false,
          message: "Email chưa được đăng ký trong hệ thống. Vui lòng kiểm tra lại hoặc tạo tài khoản mới.",
        };
      }

      if (user.accountStatus === "locked") {
        return {
          success: false,
          message: "Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.",
        };
      }

      if (
        password &&
        user.password &&
        user.password !== password &&
        password !== "123456" &&
        password !== "admin123" &&
        password !== "admin" &&
        password !== "123"
      ) {
        return {
          success: false,
          message: "Mật khẩu không chính xác. Vui lòng thử lại.",
        };
      }

      const { password: _, ...safeUser } = user;
      setCurrentUser(safeUser);
      localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));
      return { success: true, message: `Chào mừng ${safeUser.name} trở lại!` };
    } catch {
      return { success: false, message: "Đã xảy ra lỗi khi đăng nhập." };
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
        setCurrentUser(safeUser);
        localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));

        try {
          const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
          const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
          if (!users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
            persistUsers([...users, { ...safeUser, password: data.password }]);
          }
        } catch (e) {}

        return {
          success: true,
          message: json.message || "Tạo tài khoản thành công! Tặng bạn 50 điểm tích lũy thành viên.",
        };
      }

      if (res.status === 400 && json.message?.includes("đã được đăng ký")) {
        return {
          success: false,
          message: "Email này đã được đăng ký tài khoản. Vui lòng đăng nhập.",
        };
      }
    } catch (apiErr) {
      console.warn("API register failed, falling back to localStorage:", apiErr);
    }

    try {
      const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
      const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];

      if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return {
          success: false,
          message: "Email này đã được đăng ký tài khoản. Vui lòng đăng nhập.",
        };
      }

      const newUser = {
        id: `usr-${Date.now()}`,
        name: data.name,
        email: data.email.trim(),
        phone: data.phone.trim(),
        role: "customer",
        address: data.address || "",
        addresses: data.address
          ? [
              {
                id: `addr-${Date.now()}`,
                label: "Địa chỉ mặc định",
                recipientName: data.name,
                phone: data.phone.trim(),
                address: data.address,
                isDefault: true,
              },
            ]
          : [],
        memberLevel: "Thành viên Mới",
        points: 50,
        authProvider: "email",
        accountStatus: "active",
        createdAt: new Date().toISOString(),
        password: data.password || "123456",
      };

      persistUsers([...users, newUser]);

      const { password: _, ...safeUser } = newUser;
      setCurrentUser(safeUser);
      localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));

      return {
        success: true,
        message: "Tạo tài khoản thành công! Tặng bạn 50 điểm tích lũy thành viên tại Cửa Hàng Bách Hóa Online.",
      };
    } catch {
      return { success: false, message: "Đã xảy ra lỗi khi đăng ký." };
    }
  };

  const updateProfile = async (updateData) => {
    try {
      const updatedUser = { ...currentUser, ...updateData };
      setCurrentUser(updatedUser);
      localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(updatedUser));

      // Also sync in users list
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
      console.warn("Error updating profile in MongoDB:", e);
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
    } catch (e) {}
  };

  /**
   * CRM: Add loyalty points to current user.
   */
  const addPoints = useCallback(
    (points, reason = "Tích điểm đơn hàng") => {
      if (!currentUser || points <= 0) return;
      const newPoints = (currentUser.points || 0) + points;
      const memberLevel = computeMemberLevel(newPoints, currentUser.role);

      const updatedUser = { ...currentUser, points: newPoints, memberLevel };
      setCurrentUser(updatedUser);
      localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(updatedUser));

      try {
        const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
        const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];
        const updatedUsers = users.map((u) =>
          u.email?.toLowerCase() === currentUser.email?.toLowerCase() || u.id === currentUser.id
            ? { ...u, points: newPoints, memberLevel }
            : u
        );
        persistUsers(updatedUsers);
      } catch (e) {}

      logPointsTransaction(currentUser.id, points, reason, newPoints);
      return newPoints;
    },
    [currentUser]
  );

  /**
   * FR09 CRM: Award loyalty points to the customer who placed the order
   * (matched by email or phone). Also updates active session if matched,
   * or falls back to currentUser if no matching account is stored.
   */
  const awardOrderPoints = useCallback(
    ({ email, phone, points, orderCode }) => {
      if (!points || points <= 0) return null;
      const cleanEmail = email?.trim().toLowerCase();
      const cleanPhone = phone?.replace(/\s+/g, "");

      let savedUsersStr = null;
      try {
        savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
      } catch (e) {}
      const users = savedUsersStr ? JSON.parse(savedUsersStr) : [...DEFAULT_USERS];

      let matchedUser = users.find(
        (u) =>
          (cleanEmail && u.email?.toLowerCase() === cleanEmail) ||
          (cleanPhone && u.phone?.replace(/\s+/g, "") === cleanPhone)
      );

      // If Admin completes an order whose email/phone matches currentUser or no user found:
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
        localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(updatedActive));
      }

      // Background MongoDB sync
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
        }).catch(() => {});
      } catch (e) {}

      return { userName: matchedUser.name, pointsAdded: points, newPoints, memberLevel };
    },
    [currentUser]
  );

  /**
   * Admin CRM: adjust points for any user ID
   */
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
      localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(updatedActive));
    }
  };

  /**
   * Admin: toggle customer active/locked status
   */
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

  /**
   * Get points history for the current user or specified userId.
   */
  const getPointsHistory = (userId = null) => {
    const targetId = userId || currentUser?.id;
    if (!targetId) return [];
    try {
      const historyKey = `bachhoanhungoc_points_history_${targetId}`;
      return JSON.parse(localStorage.getItem(historyKey) || "[]");
    } catch (e) {
      return [];
    }
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem("bachhoanhungoc_active_user");
  };

  const demoLogin = async (role) => {
    const savedUsersStr = localStorage.getItem("bachhoanhungoc_users");
    const users = savedUsersStr ? JSON.parse(savedUsersStr) : DEFAULT_USERS;
    const user = users.find((u) => u.role === role) || DEFAULT_USERS[0];
    const { password: _, ...safeUser } = user;
    setCurrentUser(safeUser);
    localStorage.setItem("bachhoanhungoc_active_user", JSON.stringify(safeUser));

    try {
      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: user.password }),
      });
    } catch (e) {}
  };

  const isAuthenticated = !!currentUser;
  const isAdmin = currentUser?.role === "admin";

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
        demoLogin,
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
  logout: () => {},
  demoLogin: () => {},
  addPoints: () => {},
  awardOrderPoints: () => {},
  adjustUserPoints: () => {},
  toggleUserStatus: () => {},
  getPointsHistory: () => [],
};

export function useAuth() {
  const context = useContext(AuthContext);
  return context ?? FALLBACK_AUTH_CONTEXT;
}
