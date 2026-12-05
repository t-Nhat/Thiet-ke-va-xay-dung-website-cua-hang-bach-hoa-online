"use client";

import { useEffect, useState } from "react";
import type { ProductListResponse, StoreProduct } from "@/types/product";

type Result<T> = {
  path: string;
  data?: T;
  error?: string;
};

async function readProductData<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message || "Không thể tải sản phẩm.");
  }
  return response.json();
}

function useProductRequest<T>(path: string | null, load: (path: string, signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<Result<T>>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    load(path, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ path, data }); },
      (error: Error) => { if (!controller.signal.aborted) setResult({ path, error: error.message }); }
    );
    return () => controller.abort();
  }, [path, load]);

  const current = result?.path === path ? result : undefined;
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current) };
}

async function readProductList(path: string, signal: AbortSignal): Promise<StoreProduct[]> {
  const first = await readProductData<ProductListResponse>(path, signal);
  const products = new Map(first.items.map((product) => [product.id, product]));
  const pages = Math.ceil(first.total / first.limit);
  for (let page = 2; page <= pages; page += 1) {
    const next = await readProductData<ProductListResponse>(`${path}&page=${page}`, signal);
    for (const product of next.items) products.set(product.id, product);
  }
  return [...products.values()];
}

export function useProductList(query = "", enabled = true) {
  return useProductRequest(enabled ? `/api/products?limit=100&${query}` : null, readProductList);
}

export function useProduct(slug: string | undefined) {
  return useProductRequest(slug ? `/api/products/${encodeURIComponent(slug)}` : null, readProductData<StoreProduct>);
}
