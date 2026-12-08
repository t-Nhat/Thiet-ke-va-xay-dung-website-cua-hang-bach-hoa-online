"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { getCanonicalProductId, type Product, type ProductUnitKey } from "@/types/product";
import { getCartItemLineKey, getCartItemUnitPrice, normalizeCartItem, normalizeCartItems, type CartContextType, type CartItem } from "@/types/cart";
import { sanitizeProductImage } from "@/data/groceryData";
import { useAuth } from "@/context/AuthContext";
import { shoppingLoginUrl } from "@/lib/shopping-login";

export type { CartItem } from "@/types/cart";

function readStorage(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be disabled or full.
  }
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth();
  const router = useContext(AppRouterContext);
  const canShop = isAuthenticated && !isAdmin;
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [appliedVoucherCode, setAppliedVoucherCode] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const savedWishlist = readStorage("wishlist_items");
      const savedVoucher = readStorage("cart_voucher");
      let legacyVoucher: string | null = null;
      try {
        legacyVoucher = localStorage.getItem("bachhoanhungoc_cart_voucher");
      } catch {}
      setCart(
        normalizeCartItems(readStorage("cart_items")).map((item) => ({
          ...item,
          product: sanitizeProductImage(item.product),
        }))
      );
      setWishlist(Array.isArray(savedWishlist)
        ? [...new Set(savedWishlist.filter((id) => typeof id === "string").map(getCanonicalProductId))]
        : []);
      setAppliedVoucherCode(
        typeof savedVoucher === "string"
          ? savedVoucher
          : legacyVoucher && legacyVoucher.trim()
          ? legacyVoucher.trim().toUpperCase()
          : null
      );
      setIsHydrated(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (isHydrated) writeStorage("cart_items", cart);
  }, [cart, isHydrated]);

  useEffect(() => {
    if (isHydrated) writeStorage("wishlist_items", wishlist);
  }, [wishlist, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    writeStorage("cart_voucher", appliedVoucherCode);
    try {
      if (appliedVoucherCode) {
        localStorage.setItem("bachhoanhungoc_cart_voucher", appliedVoucherCode);
      } else {
        localStorage.removeItem("bachhoanhungoc_cart_voucher");
      }
    } catch {}
  }, [appliedVoucherCode, isHydrated]);

  const addToCart = (product: Product, quantity = 1, unit?: ProductUnitKey) => {
    if (!canShop) {
      const { pathname, search } = window.location;
      const target = isAuthenticated ? "/cart" : shoppingLoginUrl(pathname + search);
      if (router) router.push(target);
      else window.location.assign(target);
      return false;
    }
    const cleanProduct = sanitizeProductImage(product);
    const line = normalizeCartItem({ product: cleanProduct, quantity, selectedUnit: unit });
    if (!line) return false;
    setCart((prev) => normalizeCartItems([...prev, line]));
    setIsCartOpen(true);
    return true;
  };

  const matchesLine = (item: CartItem, idOrLineKey: string) =>
    getCartItemLineKey(item) === idOrLineKey || item.product.id === idOrLineKey;

  const removeFromCart = (idOrLineKey: string) => {
    if (!canShop) return;
    setCart((prev) => prev.filter((item) => !matchesLine(item, idOrLineKey)));
  };

  const updateQuantity = (idOrLineKey: string, quantity: number) => {
    if (!canShop || !Number.isSafeInteger(quantity)) return;
    if (quantity <= 0) {
      removeFromCart(idOrLineKey);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        matchesLine(item, idOrLineKey) ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    writeStorage("cart_items", []);
    writeStorage("cart_voucher", null);
    try {
      localStorage.removeItem("bachhoanhungoc_cart_voucher");
    } catch {}
    setCart([]);
    setAppliedVoucherCode(null);
  };

  const toggleWishlist = (productId: string) => {
    const id = getCanonicalProductId(productId);
    setWishlist((prev) =>
      prev.includes(id)
        ? prev.filter((favorite) => favorite !== id)
        : [...prev, id]
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cart: canShop ? cart : [],
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems: canShop ? totalItems : 0,
        totalPrice: canShop ? totalPrice : 0,
        isHydrated,
        isCartOpen: canShop && isCartOpen,
        setIsCartOpen,
        wishlistCount: wishlist.length,
        toggleWishlist,
        wishlist,
        appliedVoucherCode,
        setAppliedVoucherCode,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

export function useOptionalCart() {
  return useContext(CartContext) ?? null;
}
