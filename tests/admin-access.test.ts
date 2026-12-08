import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { sessionUser } from "@/lib/auth";

vi.mock("@/lib/auth", () => ({
  sessionCookie: "nhungoc_session",
  sessionUser: vi.fn(),
}));

const readSession = vi.mocked(sessionUser);

function requestAdmin(path: string, token?: string) {
  return proxy(new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `nhungoc_session=${token}` } : {},
  }));
}

describe("admin access", () => {
  beforeEach(() => readSession.mockReset());

  it("requires a server session to open the dashboard or a subpage", async () => {
    readSession.mockResolvedValue(null);

    for (const path of ["/admin", "/admin/orders"]) {
      const result = await requestAdmin(path);
      expect(result.status).toBe(307);
      expect(result.headers.get("location")).toBe("http://localhost/account/login");
    }
  });

  it("rejects a customer session", async () => {
    readSession.mockResolvedValue({ role: "CUSTOMER" } as NonNullable<Awaited<ReturnType<typeof sessionUser>>>);

    expect((await requestAdmin("/admin", "customer-token")).status).toBe(403);
    expect(readSession).toHaveBeenCalledWith("customer-token");
  });

  it("accepts an admin session and redirects after that session is revoked", async () => {
    readSession.mockResolvedValueOnce({ role: "ADMIN" } as NonNullable<Awaited<ReturnType<typeof sessionUser>>>);
    readSession.mockResolvedValueOnce(null);

    expect((await requestAdmin("/admin", "admin-token")).headers.get("x-middleware-next")).toBe("1");
    expect((await requestAdmin("/admin", "admin-token")).status).toBe(307);
  });
});
