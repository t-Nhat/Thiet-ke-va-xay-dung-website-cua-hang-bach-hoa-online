"use client";
import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { sanitizeProductImage } from "@/data/groceryData";

const CartContext = createContext(undefined);

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const isHydratedRef = useRef(false);

  // FR05: Auto-restore persisted cart & wishlist session on mount
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("cart_items");
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setCart(parsed.map((item) => ({ ...item, product: sanitizeProductImage(item.product) })));
        }
      }
      const savedWishlist = localStorage.getItem("wishlist_items");
      if (savedWishlist) {
        const parsedWish = JSON.parse(savedWishlist);
        if (Array.isArray(parsedWish)) setWishlist(parsedWish);
      }
    } catch {
      // ignore storage errors
    } finally {
      isHydratedRef.current = true;
    }
  }, []);

  // Only persist after hydration so initial [] never wipes saved session
  useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("cart_items", JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("wishlist_items", JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const addToCart = (product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      const maxStock = typeof product.stock === "number" ? product.stock : 9999;
      if (existing) {
        const nextQty = Math.min(maxStock, existing.quantity + quantity);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
        );
      }
      return [...prev, { product, quantity: Math.min(maxStock, quantity) }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const maxStock = typeof item.product?.stock === "number" ? item.product.stock : 9999;
        return { ...item, quantity: Math.min(maxStock, quantity) };
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    try {
      localStorage.removeItem("cart_items");
      localStorage.removeItem("bachhoanhungoc_cart_voucher");
    } catch {
      // ignore
    }
  };

  const toggleWishlist = (productId) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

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
        isCartOpen,
        setIsCartOpen,
        wishlistCount: wishlist.length,
        toggleWishlist,
        wishlist,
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
