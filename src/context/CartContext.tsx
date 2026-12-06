"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { getCanonicalProductId, type Product, type ProductUnitKey } from "@/types/product";
import { getCartItemLineKey, getCartItemUnitPrice, normalizeCartItem, normalizeCartItems, type CartContextType, type CartItem } from "@/types/cart";
import { sanitizeProductImage } from "@/data/groceryData";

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
    const cleanProduct = sanitizeProductImage(product);
    const line = normalizeCartItem({ product: cleanProduct, quantity, selectedUnit: unit });
    if (!line) return;
    setCart((prev) => normalizeCartItems([...prev, line]));
    setIsCartOpen(true);
  };

  const matchesLine = (item: CartItem, idOrLineKey: string) =>
    getCartItemLineKey(item) === idOrLineKey || item.product.id === idOrLineKey;

  const removeFromCart = (idOrLineKey: string) => {
    setCart((prev) => prev.filter((item) => !matchesLine(item, idOrLineKey)));
  };

  const updateQuantity = (idOrLineKey: string, quantity: number) => {
    if (!Number.isSafeInteger(quantity)) return;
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
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        totalPrice,
        isHydrated,
        isCartOpen,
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
