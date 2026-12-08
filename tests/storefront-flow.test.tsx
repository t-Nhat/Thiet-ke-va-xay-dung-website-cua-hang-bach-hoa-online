import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getProduct } from "@/app/api/products/[id]/route";
import { GET as getReviews, POST as writeReview } from "@/app/api/products/[id]/reviews/route";
import { GET as listProducts } from "@/app/api/products/route";
import { POST as checkVoucher } from "@/app/api/vouchers/check/route";
import ProductDetailPage from "@/components/commerce-nhat/ProductDetailPage";
import LegacyHaoHaoPage from "@/components/commerce-nhat/LegacyHaoHaoPage";
import CartPage from "@/components/commerce-nhat/CartPage";
import CollectionsPage from "@/components/commerce-nhat/CollectionsPage";
import SearchPage from "@/components/commerce-nhat/SearchPage";
import WishlistPage from "@/components/commerce-nhat/WishlistPage";
import { DEFAULT_SEED_PRODUCTS } from "@/lib/db/schema";
import { setupCommerceTestDatabase } from "./helpers/commerce-db";

const route = vi.hoisted(() => ({ slug: "", search: "", redirect: vi.fn() }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true, isAdmin: false }) }));
vi.mock("next/navigation", async (original) => ({
  ...await original<typeof import("next/navigation")>(),
  useParams: () => ({ slug: route.slug }),
  useSearchParams: () => new URLSearchParams(route.search),
  permanentRedirect: (path: string) => route.redirect(path),
}));

const host = "http://localhost";

async function localFetch(path: string, options?: RequestInit) {
  const url = new URL(path, host);
  const request = new Request(url, options);
  if (url.pathname === "/api/vouchers/check") return checkVoucher(request);
  if (url.pathname === "/api/products") return listProducts(request);
  const [, , , id, reviews] = url.pathname.split("/");
  const context = { params: Promise.resolve({ id: decodeURIComponent(id) }) };
  if (reviews) {
    return request.method === "POST" ? writeReview(request, context) : getReviews(request, context);
  }
  return getProduct(request, context);
}

describe("Storefront and cart", () => {
  let cleanupDb: () => void | Promise<void>;

  beforeEach(async () => {
    ({ cleanup: cleanupDb } = await setupCommerceTestDatabase({ seed: true }));
    vi.stubGlobal("fetch", vi.fn(localFetch));
    localStorage.clear();
  });

  afterEach(async () => {
    await cleanupDb?.();
    vi.unstubAllGlobals();
  });

  it("loads the selected product and submits a review only for that product", async () => {
    const item = DEFAULT_SEED_PRODUCTS.find((product) => product.id !== "sp-hao-hao")!;
    route.slug = item.slug;
    render(<ProductDetailPage />);
    expect(await screen.findByRole("heading", { name: item.name })).toBeVisible();
    const reviews = await screen.findByRole("region", { name: "Đánh giá sản phẩm" });
    expect(await within(reviews).findByText("Chưa có đánh giá.")).toBeVisible();
    fireEvent.change(within(reviews).getByLabelText("Tên hiển thị"), { target: { value: "An" } });
    fireEvent.change(within(reviews).getByLabelText("Nội dung đánh giá"), { target: { value: "Sản phẩm đúng mô tả." } });
    fireEvent.click(within(reviews).getByRole("button", { name: "Gửi đánh giá" }));
    expect(await within(reviews).findByText("Sản phẩm đúng mô tả.")).toBeVisible();

    const own = await localFetch(`/api/products/${encodeURIComponent(item.id)}/reviews`);
    expect(await own.json()).toMatchObject([{ productId: item.id, authorName: "An" }]);
    const other = await localFetch("/api/products/sp-hao-hao/reviews");
    expect(await other.json()).toEqual([]);
    LegacyHaoHaoPage();
    expect(route.redirect).toHaveBeenCalledWith("/products/mi-hao-hao-tom-chua-cay-goi-75g");
  });

  it("lists live products, searches by keyword and restores the canonical saved favorite", async () => {
    const item = DEFAULT_SEED_PRODUCTS.find((product) => product.id === "sp-hao-hao")!;
    const expectedRoute = `/products/${item.slug}`;
    const catalog = render(<CollectionsPage />);
    expect(await screen.findByRole("link", { name: item.name })).toHaveAttribute("href", expectedRoute);
    catalog.unmount();

    route.search = "q=hao+hao";
    const search = render(<SearchPage />);
    expect(await screen.findByRole("link", { name: item.name })).toHaveAttribute("href", expectedRoute);
    search.unmount();

    localStorage.setItem("wishlist_items", JSON.stringify(["n-1"]));
    render(<WishlistPage />);
    expect(await screen.findByRole("link", { name: item.name })).toHaveAttribute("href", expectedRoute);
  });

  it("keeps pack variants distinct and recalculates a voucher across quantity changes and reloads", async () => {
    const item = DEFAULT_SEED_PRODUCTS.find((product) => product.id === "sp-hao-hao")!;
    localStorage.setItem("cart_items", JSON.stringify([
      { product: item, quantity: 1 },
      { product: item, selectedUnit: "thung", quantity: 1 },
    ]));
    const cart = render(<CartPage />);
    const voucher = await screen.findByLabelText("Mã ưu đãi / Khuyến mãi");
    fireEvent.change(voucher, { target: { value: "NHUNGOC10" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    expect(await screen.findByText(/Áp dụng mã "NHUNGOC10" thành công/)).toBeVisible();
    expect(screen.getByText(/^-15\.000/)).toBeVisible();

    const smallPack = screen.getByRole("button", { name: /Tăng số lượng.*Gói 75g/ });
    fireEvent.click(smallPack);
    await waitFor(() => expect(screen.getByText(/^-15\.500/)).toBeVisible());
    cart.unmount();

    render(<CartPage />);
    expect(await screen.findByText(/^-15\.500/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Xóa.*Gói 75g/ }));
    expect(await screen.findByText(/^-14\.500/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Tăng số lượng.*Gói 75g/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Tăng số lượng.*Thùng 30 gói/ })).toBeVisible();
  });
});
