import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as list, POST as create } from "@/app/api/products/route";
import { DELETE as remove, GET as read, PATCH as update } from "@/app/api/products/[id]/route";
import { setupCommerceTestDatabase } from "./helpers/commerce-db";

const endpoint = "http://localhost/api/products";
const product = {
  id: "test-rice",
  name: "Gạo thơm",
  price: 55000,
  image: "/images/rice.png",
  stock: 5,
  variants: [{ unit: "goi", label: "Gói", price: 55000, stock: 5 }],
};

function write(method: string, role?: string, body?: unknown) {
  return new Request(endpoint, {
    method,
    headers: { ...(role ? { "x-user-id": "test-user", "x-user-role": role } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("Product API", () => {
  let cleanup: (() => void | Promise<void>) | undefined;

  afterEach(async () => {
    await cleanup?.();
    cleanup = undefined;
    vi.unstubAllEnvs();
  });

  it("creates, lists, finds, updates and deletes PostgreSQL-backed products", async () => {
    ({ cleanup } = await setupCommerceTestDatabase());

    const created = await create(write("POST", "admin", product));
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ ...product, slug: "gao-thom", totalStock: 5 });

    const byId = await read(new Request(endpoint), context(product.id));
    const bySlug = await read(new Request(endpoint), context("gao-thom"));
    expect(byId.status).toBe(200);
    expect(await bySlug.json()).toMatchObject({ id: product.id });

    const matches = await list(new Request(`${endpoint}?q=gao&minPrice=50000&sort=price-asc&limit=1`));
    expect(matches.status).toBe(200);
    expect(await matches.json()).toMatchObject({ items: [{ id: product.id }], total: 1, page: 1, limit: 1 });

    const updated = await update(write("PATCH", "staff", { price: 60000, isActive: false }), context("gao-thom"));
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({ price: 60000 });
    expect((await read(new Request(endpoint), context("gao-thom"))).status).toBe(404);
    const staffRead = new Request(`${endpoint}?includeInactive=true`, {
      headers: { "x-user-id": "test-staff", "x-user-role": "staff" },
    });
    expect((await read(staffRead, context("gao-thom"))).status).toBe(200);
    expect((await remove(write("DELETE", "admin"), context(product.id))).status).toBe(204);
    expect((await read(staffRead, context(product.id))).status).toBe(404);
  });

  it("validates auth, input and missing database errors", async () => {
    vi.stubEnv("DATABASE_URL", "");
    expect((await list(new Request(endpoint))).status).toBe(503);
    expect((await create(write("POST", undefined, product))).status).toBe(401);
    expect((await create(write("POST", "customer", product))).status).toBe(403);
    expect((await create(write("POST", "admin", { ...product, price: -1 }))).status).toBe(400);
    expect((await update(write("PATCH", "admin", {}), context(product.id))).status).toBe(400);
  });

  it("does not accept demo identity headers when running the production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await create(write("POST", "admin", product))).status).toBe(401);
  });
});
