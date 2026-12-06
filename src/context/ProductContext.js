"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { DEFAULT_GROCERY_PRODUCTS, sanitizeProductsList } from "@/data/groceryData";
import { NOODLE_PRODUCTS, CATALOG_PRODUCTS, FLASH_SALE_PRODUCTS } from "@/data/mockData";

const ProductContext = createContext(undefined);

function buildDefaultStoreProducts() {
  const seenSlugs = new Set(DEFAULT_GROCERY_PRODUCTS.map((p) => p.slug));
  const merged = [...DEFAULT_GROCERY_PRODUCTS];
  for (const extra of [...NOODLE_PRODUCTS, ...CATALOG_PRODUCTS]) {
    if (
      !extra?.slug ||
      seenSlugs.has(extra.slug) ||
      extra.slug === "mi-ly-modern-lau-thai-tom-67g" ||
      extra.slug === "thuc-uong-lua-mach-milo-activego-nestle-hu-400g"
    ) {
      continue;
    }
    seenSlugs.add(extra.slug);
    merged.push({
      soldCount: 85,
      rating: 4.9,
      reviewsCount: 12,
      brand: "Việt Nam",
      origin: "Việt Nam",
      ...extra,
    });
  }
  return merged;
}

const DEFAULT_STORE_PRODUCTS = buildDefaultStoreProducts();
const EXTRA_SLUG_LOOKUP_PRODUCTS = [
  ...DEFAULT_STORE_PRODUCTS,
  ...NOODLE_PRODUCTS,
  ...CATALOG_PRODUCTS,
  ...FLASH_SALE_PRODUCTS,
];

function mergeWithMissingDefaults(list) {
  const sanitized = sanitizeProductsList(list);
  const existingKeys = new Set(
    sanitized.flatMap((p) => [p.slug, p.id].filter(Boolean))
  );
  const extras = DEFAULT_STORE_PRODUCTS.filter(
    (d) => !existingKeys.has(d.slug) && !existingKeys.has(d.id)
  );
  return extras.length > 0 ? [...sanitized, ...extras] : sanitized;
}

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function ProductProvider({ children }) {
  const [products, setProducts] = useState(DEFAULT_STORE_PRODUCTS);
  const [isLoading, setIsLoading] = useState(false);

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/products?fallback=1");
      if (res.ok) {
        const json = await res.json();
        const incoming = Array.isArray(json.data)
          ? json.data
          : Array.isArray(json.items)
          ? json.items
          : null;
        if (incoming && incoming.length > 0 && json.source !== "fallback_defaults") {
          const merged = mergeWithMissingDefaults(incoming);
          setProducts(merged);
          try {
            localStorage.setItem("bachhoanhungoc_products", JSON.stringify(merged));
          } catch {}
          return;
        }
      }
    } catch (e) {
      console.warn("API /api/products unreachable, fallback to localStorage:", e);
    } finally {
      setIsLoading(false);
    }

    // Fallback to localStorage if API fails or is offline
    try {
      const saved = localStorage.getItem("bachhoanhungoc_products");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const merged = mergeWithMissingDefaults(parsed);
          setProducts(merged);
          localStorage.setItem("bachhoanhungoc_products", JSON.stringify(merged));
          return;
        }
      }
      localStorage.setItem("bachhoanhungoc_products", JSON.stringify(DEFAULT_STORE_PRODUCTS));
    } catch {}
  };

  useEffect(() => {
    fetchProducts();

    const handleProductsSync = () => {
      try {
        const saved = localStorage.getItem("bachhoanhungoc_products");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(mergeWithMissingDefaults(parsed));
          }
        }
      } catch {}
    };

    window.addEventListener("bachhoanhungoc_products_updated", handleProductsSync);
    return () => window.removeEventListener("bachhoanhungoc_products_updated", handleProductsSync);
  }, []);

  const saveProducts = (updated) => {
    setProducts(updated);
    try {
      localStorage.setItem("bachhoanhungoc_products", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save products to storage:", e);
    }
  };

  const addProduct = async (data) => {
    const id = `sp-${Date.now()}`;
    const slug = `${slugify(data.name)}-${id.slice(-4)}`;
    const newProduct = {
      ...data,
      id,
      slug,
      soldCount: 0,
      rating: 5,
      reviewsCount: 1,
    };

    // Optimistic UI update
    saveProducts([newProduct, ...products]);

    // Send to PostgreSQL API
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProduct),
      });
      if (res.ok) {
        const json = await res.json();
        const remoteId = json.id || json.data?.id;
        if (remoteId && remoteId !== id) {
          const updatedWithRemoteId = [
            { ...newProduct, id: String(remoteId) },
            ...products.filter((p) => p.id !== id),
          ];
          saveProducts(updatedWithRemoteId);
        }
      }
    } catch (e) {
      console.warn("Error syncing addProduct with PostgreSQL:", e);
    }
  };

  const updateProduct = async (id, updated) => {
    const updatedList = products.map((item) => {
      if (item.id === id || item._id === id) {
        const nameChanged = updated.name && updated.name !== item.name;
        const slug = nameChanged ? slugify(updated.name) : item.slug;
        return { ...item, ...updated, slug };
      }
      return item;
    });
    saveProducts(updatedList);

    // Sync to PostgreSQL
    try {
      await fetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
    } catch (e) {
      console.warn("Error syncing updateProduct with PostgreSQL:", e);
    }
  };

  const deleteProduct = async (id) => {
    const updated = products.filter((item) => item.id !== id && item._id !== id);
    saveProducts(updated);

    // Sync to PostgreSQL
    try {
      await fetch(`/api/products/${id}`, {
        method: "DELETE",
      });
    } catch (e) {
      console.warn("Error syncing deleteProduct with PostgreSQL:", e);
    }
  };

  const resetProducts = async () => {
    saveProducts(DEFAULT_STORE_PRODUCTS);
    try {
      await fetch("/api/seed", { method: "POST" });
    } catch {}
  };

  const getProductBySlug = (slug) => {
    const key = decodeURIComponent(String(slug || "")).trim();
    if (!key) return undefined;
    return (
      products.find((p) => p.slug === key || p.id === key || p._id === key) ||
      EXTRA_SLUG_LOOKUP_PRODUCTS.find((p) => p.slug === key || p.id === key)
    );
  };

  const getProductById = (id) => {
    const key = String(id || "").trim();
    if (!key) return undefined;
    return (
      products.find((p) => p.id === key || p._id === key) ||
      EXTRA_SLUG_LOOKUP_PRODUCTS.find((p) => p.id === key)
    );
  };

  return (
    <ProductContext.Provider
      value={{
        products,
        isLoading,
        addProduct,
        updateProduct,
        deleteProduct,
        resetProducts,
        getProductBySlug,
        getProductById,
        refreshProducts: fetchProducts,
      }}
    >
      {children}
    </ProductContext.Provider>
  );
}

export function useProducts() {
  const context = useContext(ProductContext);
  if (!context) {
    throw new Error("useProducts must be used within a ProductProvider");
  }
  return context;
}
