import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CATALOG_PRODUCTS,
  FLASH_SALE_PRODUCTS,
  NOODLE_PRODUCTS,
} from "@/data/mockData";
import {
  DEMO_SESSION_COOKIE_NAME,
  getSessionFromRequest,
  resetAuthAdapterForTest,
  serializeSessionCookie,
  setAuthAdapterForTest,
} from "@/lib/adapters/auth";
import {
  confirmOrderPayment,
  PaymentConfirmationAuthError,
  PaymentConfirmationTransitionError,
  resetPaymentConfirmationAdapterForTest,
  setPaymentConfirmationAdapterForTest,
} from "@/lib/adapters/payment-confirmation";
import {
  getReviewAdapter,
  resetReviewAdapterForTest,
  ReviewProductNotFoundError,
  ReviewValidationError,
  setReviewAdapterForTest,
} from "@/lib/adapters/reviews";
import {
  resetVoucherAdapterForTest,
  setVoucherAdapterForTest,
  validateVoucher,
} from "@/lib/adapters/voucher";
import {
  buildBankTransferInstruction,
  calculateShippingFee,
  DEFAULT_DEMO_BANK_CONFIG,
  DEFAULT_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  generateOrderCode,
  getDemoBankConfig,
  getInitialOrderStatuses,
  isValidOrderCode,
  ORDER_CODE_PREFIX,
} from "@/lib/constants/order";
import {
  DatabaseNotConfiguredError,
  getDbExecutor,
  isDatabaseNotConfiguredError,
  resetDbExecutorForTest,
  setDbExecutorForTest,
} from "@/lib/db/client";
import {
  DEFAULT_SEED_PRODUCTS,
  ensureDatabaseReady,
  ensureSchema,
  seedDefaultProducts,
  seedProductsIfEmpty,
} from "@/lib/db/schema";
import {
  getCartItemUnitPrice,
  normalizeCartItems,
} from "@/types/cart";
import type { Order } from "@/types/order";
import { getProductSlug, getProductStock } from "@/types/product";
import { createPgMemExecutor, setupPgMemTestDatabase } from "./helpers/pg-mem";

const ORIGINAL_ENV = { ...process.env };

function restoreEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    process.env[key] = value;
  }
  delete process.env.DATABASE_URL;
}

describe("M1 Foundation", () => {
  beforeEach(() => {
    restoreEnv();
    resetDbExecutorForTest();
    resetAuthAdapterForTest();
    resetVoucherAdapterForTest();
    resetReviewAdapterForTest();
    resetPaymentConfirmationAdapterForTest();
  });

  afterEach(() => {
    resetDbExecutorForTest();
    resetAuthAdapterForTest();
    resetVoucherAdapterForTest();
    resetReviewAdapterForTest();
    resetPaymentConfirmationAdapterForTest();
    restoreEnv();
  });

  describe("MockData, Product & Cart Contracts", () => {
    it("assigns unique slugs and canonical Hảo Hảo variants in mockData", () => {
      const allProducts = [
        ...FLASH_SALE_PRODUCTS,
        ...NOODLE_PRODUCTS,
        ...CATALOG_PRODUCTS,
      ];
      const slugs = allProducts.map((p) => p.slug);
      expect(slugs.every((slug) => typeof slug === "string" && slug.length > 0)).toBe(
        true
      );
      expect(new Set(slugs).size).toBe(allProducts.length);

      const haoHao = NOODLE_PRODUCTS.find((p) => p.id === "n-1");
      expect(haoHao?.slug).toBe("mi-hao-hao-tom-chua-cay-goi-75g");
      expect(haoHao?.variants).toHaveLength(2);
      expect(haoHao?.variants?.[0]).toMatchObject({
        unit: "goi",
        price: 5000,
      });
      expect(haoHao?.variants?.[1]).toMatchObject({
        unit: "thung",
        price: 145000,
      });

      const flashHaoHao = FLASH_SALE_PRODUCTS.find((p) => p.id === "fs-1");
      expect(flashHaoHao?.slug).toBe(
        "mi-hao-hao-tom-chua-cay-goi-75g-flash-sale"
      );
    });

    it("normalizes legacy localStorage cart shapes and distinguishes unit variants", () => {
      const haoHao = NOODLE_PRODUCTS[0];
      const normalized = normalizeCartItems([
        {
          product: {
            id: "legacy-1",
            name: "Sản phẩm cũ",
            price: 12000,
            image: "/legacy.png",
          },
          quantity: 2,
        },
        {
          product: haoHao,
          quantity: 3,
          selectedUnit: "goi",
        },
        {
          product: haoHao,
          quantity: 1,
          selectedUnit: "thung",
        },
        {
          product: haoHao,
          quantity: 2,
          selectedUnit: "goi",
        },
        { invalid: true },
      ]);

      expect(normalized).toHaveLength(3);
      expect(normalized[0]).toMatchObject({
        quantity: 2,
        unitPrice: 12000,
        lineKey: "legacy-1::default",
      });
      expect(normalized[1]).toMatchObject({
        quantity: 5,
        selectedUnit: "goi",
        unitPrice: 5000,
        lineKey: "n-1::goi",
      });
      expect(normalized[2]).toMatchObject({
        quantity: 1,
        selectedUnit: "thung",
        unitPrice: 145000,
        lineKey: "n-1::thung",
      });
      expect(getCartItemUnitPrice(normalized[2])).toBe(145000);
      expect(getProductSlug({ id: "p1" })).toBe("p1");
      expect(getProductStock({ totalStock: 15 })).toBe(15);
    });

    it("drops corrupt quantities and product data, and merges by product and unit", () => {
      const product = NOODLE_PRODUCTS[0];
      expect(normalizeCartItems([
        { product, quantity: 0 },
        { product, quantity: -1 },
        { product, quantity: Number.NaN },
        { product: { ...product, name: " " }, quantity: 1 },
        { product: { ...product, price: -1 }, quantity: 1 },
        { product, quantity: 2, selectedUnit: " " },
        { product, quantity: 1, selectedUnit: "goi", lineKey: "stale", unitPrice: -1 },
      ])).toMatchObject([
        { quantity: 3, selectedUnit: "goi", lineKey: "n-1::goi", unitPrice: 5000 },
      ]);
    });
  });

  describe("Order Constants & Bank Transfer Helpers", () => {
    it("generates and validates NHUNGOC- order codes", () => {
      const code1 = generateOrderCode(new Date("2026-12-05T00:00:00Z"));
      const code2 = generateOrderCode(new Date("2026-12-05T00:00:00Z"));

      expect(code1.startsWith(`${ORDER_CODE_PREFIX}20261205-`)).toBe(true);
      expect(isValidOrderCode(code1)).toBe(true);
      expect(isValidOrderCode(code2)).toBe(true);
      expect(code1).not.toBe(code2);
      expect(isValidOrderCode("NHUNGOC-1082")).toBe(true);

      expect(isValidOrderCode("")).toBe(false);
      expect(isValidOrderCode("NHUNGOC-")).toBe(false);
      expect(isValidOrderCode("nhungoc-1234")).toBe(false);
      expect(isValidOrderCode("OTHER-1234")).toBe(false);
      expect(isValidOrderCode(`${code1}\n`)).toBe(false);
      expect(() => generateOrderCode(new Date(Number.NaN))).toThrow(RangeError);
    });

    it("computes shipping fees and initial statuses by payment method", () => {
      expect(DEFAULT_SHIPPING_FEE).toBe(25000);
      expect(FREE_SHIPPING_THRESHOLD).toBe(300000);

      expect(calculateShippingFee(0)).toBe(0);
      expect(calculateShippingFee(Number.NaN)).toBe(0);
      expect(calculateShippingFee(150000)).toBe(25000);
      expect(calculateShippingFee(150000, true)).toBe(0);
      expect(calculateShippingFee(300000)).toBe(0);

      expect(getInitialOrderStatuses("COD")).toEqual({
        orderStatus: "PENDING",
        paymentStatus: "UNPAID",
      });
      expect(getInitialOrderStatuses("BANK_TRANSFER")).toEqual({
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "AWAITING_PAYMENT",
      });
    });

    it("supports env overrides on demo bank config and builds transfer instructions", () => {
      expect(getDemoBankConfig()).toEqual(DEFAULT_DEMO_BANK_CONFIG);

      process.env.DEMO_BANK_NAME = " Techcombank ";
      process.env.DEMO_BANK_BRANCH = "  ";
      process.env.DEMO_BANK_CODE = "TCB";
      process.env.DEMO_BANK_ACCOUNT_NUMBER = "999988887777";
      process.env.DEMO_BANK_ACCOUNT_HOLDER = "NGUYEN THI NHU NGOC";

      const instruction = buildBankTransferInstruction("NHUNGOC-20261205-TEST01", 170000);
      expect(instruction).toMatchObject({
        bankName: "Techcombank",
        bankCode: "TCB",
        accountNumber: "999988887777",
        accountHolder: "NGUYEN THI NHU NGOC",
        branch: DEFAULT_DEMO_BANK_CONFIG.branch,
        orderCode: "NHUNGOC-20261205-TEST01",
        amount: 170000,
        transferContent: "NHUNGOC-20261205-TEST01",
      });
    });
  });

  describe("PostgreSQL Client & pg-mem Schema / Seed", () => {
    it("throws DatabaseNotConfiguredError (503) when DATABASE_URL is unset and no test executor is registered", () => {
      expect(() => getDbExecutor()).toThrow(DatabaseNotConfiguredError);
      try {
        getDbExecutor();
      } catch (err) {
        expect(isDatabaseNotConfiguredError(err)).toBe(true);
        expect((err as DatabaseNotConfiguredError).statusCode).toBe(503);
        expect((err as DatabaseNotConfiguredError).code).toBe(
          "DATABASE_UNCONFIGURED"
        );
      }

      process.env.DATABASE_URL = "   ";
      expect(() => getDbExecutor()).toThrow(DatabaseNotConfiguredError);
    });

    it("creates schema idempotently and seeds 21 deduplicated canonical products on pg-mem", async () => {
      const { executor } = createPgMemExecutor();
      setDbExecutorForTest(executor);
      expect(getDbExecutor()).toBe(executor);

      expect(DEFAULT_SEED_PRODUCTS).toHaveLength(21);
      const seedSlugs = DEFAULT_SEED_PRODUCTS.map((p) => p.slug);
      expect(new Set(seedSlugs).size).toBe(21);

      await Promise.all([ensureSchema(executor), ensureSchema(executor)]);

      const firstSeedCount = await seedDefaultProducts(executor);
      expect(firstSeedCount).toBe(21);
      const secondSeedCount = await seedDefaultProducts(executor);
      expect(secondSeedCount).toBe(0);

      const haoHaoRow = await executor.query<{
        id: string;
        slug: string;
        variants: Array<{ unit: string; price: number }>;
      }>(`SELECT id, slug, variants FROM products WHERE slug = $1`, [
        "mi-hao-hao-tom-chua-cay-goi-75g",
      ]);
      expect(haoHaoRow.rows).toHaveLength(1);
      expect(haoHaoRow.rows[0].id).toBe("sp-hao-hao");
      expect(haoHaoRow.rows[0].variants).toHaveLength(2);
    });

    it("seedProductsIfEmpty does not re-seed after products are deleted on the same executor", async () => {
      const { executor } = createPgMemExecutor();
      await ensureDatabaseReady(executor);

      await executor.query(`DELETE FROM products`);
      const reseeded = await seedProductsIfEmpty(executor);
      expect(reseeded).toBe(false);

      const countRes = await executor.query<{ count: string | number }>(
        `SELECT COUNT(*) AS count FROM products`
      );
      expect(Number(countRes.rows[0].count)).toBe(0);
    });

    it("commits and rolls back transactions and enforces FK cascades", async () => {
      const ctx = await setupPgMemTestDatabase({ seed: true });
      try {
        await ctx.executor.transaction(async (tx) => {
          await tx.query(
            `INSERT INTO orders (
              id, order_code, buyer_id, recipient_name, phone, address,
              payment_method, order_status, payment_status, subtotal,
              discount_amount, shipping_fee, total_amount
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [
              "ord-1",
              "NHUNGOC-20261205-TX0001",
              "buyer-1",
              "Nguyễn Văn A",
              "0901234567",
              "123 Lê Lợi, Q1",
              "COD",
              "PENDING",
              "UNPAID",
              50000,
              0,
              25000,
              75000,
            ]
          );
          await tx.query(
            `INSERT INTO order_items (
              id, order_id, product_id, product_slug, product_name,
              unit, unit_label, unit_price, quantity, line_total
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              "oi-1",
              "ord-1",
              "sp-hao-hao",
              "mi-hao-hao-tom-chua-cay-goi-75g",
              "Mì Hảo Hảo tôm chua cay gói 75g",
              "goi",
              "Gói 75g",
              5000,
              10,
              50000,
            ]
          );
        });

        await expect(
          ctx.executor.transaction(async (tx) => {
            await tx.query(
              `INSERT INTO orders (
                id, order_code, buyer_id, recipient_name, phone, address,
                payment_method, order_status, payment_status, subtotal,
                discount_amount, shipping_fee, total_amount
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
              [
                "ord-rollback",
                "NHUNGOC-20261205-ROLL01",
                "buyer-1",
                "Rollback User",
                "0909999999",
                "456 Đường B",
                "COD",
                "PENDING",
                "UNPAID",
                10000,
                0,
                25000,
                35000,
              ]
            );
            throw new Error("Simulated failure");
          })
        ).rejects.toThrow("Simulated failure");

        const rolledBack = await ctx.executor.query(
          `SELECT id FROM orders WHERE id = $1`,
          ["ord-rollback"]
        );
        expect(rolledBack.rows).toHaveLength(0);

        await ctx.executor.query(`DELETE FROM orders WHERE id = $1`, ["ord-1"]);
        const cascadedItems = await ctx.executor.query(
          `SELECT id FROM order_items WHERE order_id = $1`,
          ["ord-1"]
        );
        expect(cascadedItems.rows).toHaveLength(0);
      } finally {
        ctx.cleanup();
      }
    });
  });

  describe("Teammate Adapters", () => {
    it("AuthSessionAdapter parses headers/cookies and fails closed on invalid roles or malformed cookies", async () => {
      const anonReq = new Request("http://localhost/api/orders");
      expect(await getSessionFromRequest(anonReq)).toBeNull();

      const headerReq = new Request("http://localhost/api/orders", {
        headers: {
          "x-user-id": "user-123",
          "x-user-role": "admin",
          "x-user-name": encodeURIComponent("Quản trị"),
        },
      });
      expect(await getSessionFromRequest(headerReq)).toEqual({
        userId: "user-123",
        role: "admin",
        name: "Quản trị",
      });

      const defaultRoleReq = new Request("http://localhost/api/orders", {
        headers: { "x-user-id": "buyer-1" },
      });
      expect(await getSessionFromRequest(defaultRoleReq)).toEqual({
        userId: "buyer-1",
        role: "customer",
      });

      const cookieValue = serializeSessionCookie({
        userId: "staff-1",
        role: "staff",
        email: "staff@nhungoc.vn",
      });
      const cookieReq = new Request("http://localhost/api/orders", {
        headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}=${cookieValue}` },
      });
      expect(await getSessionFromRequest(cookieReq)).toEqual({
        userId: "staff-1",
        role: "staff",
        email: "staff@nhungoc.vn",
      });

      const invalidRoleReq = new Request("http://localhost/api/orders", {
        headers: { "x-user-id": "hacker", "x-user-role": "superadmin" },
      });
      expect(await getSessionFromRequest(invalidRoleReq)).toBeNull();

      const malformedCookieReq = new Request("http://localhost/api/orders", {
        headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}={not-json` },
      });
      expect(await getSessionFromRequest(malformedCookieReq)).toBeNull();

      setAuthAdapterForTest({
        async getSession() {
          return { userId: "mock-user", role: "staff" };
        },
      });
      expect(await getSessionFromRequest(anonReq)).toEqual({
        userId: "mock-user",
        role: "staff",
      });
    });

    it("VoucherAdapter handles valid, expired, ineligible, unknown, and FREESHIP codes", async () => {
      const percentRes = await validateVoucher({
        code: "  nhungoc10 ",
        subtotal: 200000,
      });
      expect(percentRes).toMatchObject({
        valid: true,
        status: "VALID",
        code: "NHUNGOC10",
        discountType: "PERCENT",
        discountAmount: 20000,
      });

      const ineligible20k = await validateVoucher({
        code: "GIAM20K",
        subtotal: 90000,
      });
      expect(ineligible20k).toMatchObject({
        valid: false,
        status: "INELIGIBLE",
        discountAmount: 0,
        minOrderAmount: 100000,
      });

      const valid20k = await validateVoucher({
        code: "GIAM20K",
        subtotal: 120000,
      });
      expect(valid20k).toMatchObject({
        valid: true,
        status: "VALID",
        discountAmount: 20000,
      });

      const ineligible50k = await validateVoucher({
        code: "NHUNGOC50K",
        subtotal: 250000,
      });
      expect(ineligible50k.status).toBe("INELIGIBLE");

      const valid50k = await validateVoucher({
        code: "NHUNGOC50K",
        subtotal: 300000,
      });
      expect(valid50k).toMatchObject({
        valid: true,
        status: "VALID",
        discountAmount: 50000,
      });

      const freeship = await validateVoucher({
        code: "FREESHIP",
        subtotal: 100000,
        shippingFee: 25000,
      });
      expect(freeship).toMatchObject({
        valid: true,
        status: "VALID",
        discountType: "FREE_SHIPPING",
        discountAmount: 25000,
        shippingDiscount: 25000,
      });

      expect((await validateVoucher({ code: "EXPIRED10", subtotal: 200000 })).status).toBe(
        "EXPIRED"
      );
      expect((await validateVoucher({ code: "EXPIRED20", subtotal: 200000 })).status).toBe(
        "EXPIRED"
      );
      expect((await validateVoucher({ code: "KHONGCO", subtotal: 200000 })).status).toBe(
        "NOT_FOUND"
      );
      expect((await validateVoucher({ code: "NHUNGOC10", subtotal: 0 })).status).toBe(
        "INELIGIBLE"
      );

      setVoucherAdapterForTest({
        async validateVoucher(input) {
          return {
            valid: true,
            status: "VALID",
            code: input.code,
            discountType: "FIXED",
            discountAmount: 5000,
            message: "Custom adapter",
          };
        },
      });
      expect((await validateVoucher({ code: "CUSTOM", subtotal: 10000 })).discountAmount).toBe(
        5000
      );
    });

    it("ReviewAdapter requires DB when unconfigured and persists reviews by product ID or slug", async () => {
      const adapter = getReviewAdapter();
      await expect(adapter.listReviews("sp-hao-hao")).rejects.toThrow(
        DatabaseNotConfiguredError
      );

      const ctx = await setupPgMemTestDatabase({ seed: true });
      try {
        expect(await adapter.listReviews("sp-hao-hao")).toEqual([]);

        const created = await adapter.submitReview(
          "mi-hao-hao-tom-chua-cay-goi-75g",
          {
            authorName: "Chị Lan",
            rating: 5,
            comment: "Mì ngon, giao hàng nhanh!",
          }
        );
        expect(created).toMatchObject({
          productId: "sp-hao-hao",
          authorName: "Chị Lan",
          rating: 5,
          comment: "Mì ngon, giao hàng nhanh!",
        });

        const listed = await adapter.listReviews("sp-hao-hao");
        expect(listed).toHaveLength(1);
        expect(listed[0].id).toBe(created.id);

        await expect(
          adapter.submitReview("sp-hao-hao", {
            authorName: "",
            rating: 5,
            comment: "Thiếu tên",
          })
        ).rejects.toThrow(ReviewValidationError);

        await expect(
          adapter.submitReview("sp-hao-hao", {
            authorName: "Khách",
            rating: 6,
            comment: "Sao không hợp lệ",
          })
        ).rejects.toThrow(ReviewValidationError);

        await expect(adapter.listReviews("non-existent-slug")).rejects.toThrow(
          ReviewProductNotFoundError
        );
      } finally {
        ctx.cleanup();
      }

      setReviewAdapterForTest({
        async listReviews() {
          return [];
        },
        async submitReview(productId, input) {
          return {
            id: "mock-r1",
            productId,
            authorName: input.authorName,
            rating: input.rating,
            comment: input.comment,
            createdAt: new Date().toISOString(),
          };
        },
      });
      expect(await getReviewAdapter().listReviews("any")).toEqual([]);
    });

    it("PaymentConfirmationAdapter enforces admin/staff role and valid order transitions", () => {
      const baseOrder: Order = {
        id: "ord-100",
        orderCode: "NHUNGOC-20261205-PAY001",
        buyerId: "buyer-1",
        shipping: {
          recipientName: "Trần Văn B",
          phone: "0912345678",
          address: "10 Nguyễn Huệ",
        },
        paymentMethod: "BANK_TRANSFER",
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "AWAITING_PAYMENT",
        items: [],
        subtotal: 145000,
        discountAmount: 0,
        shippingFee: 25000,
        totalAmount: 170000,
        voucherCode: null,
        createdAt: "2026-12-05T00:00:00.000Z",
        updatedAt: "2026-12-05T00:00:00.000Z",
      };

      expect(
        confirmOrderPayment(baseOrder, { userId: "admin-1", role: "admin" })
      ).toEqual({
        orderStatus: "CONFIRMED",
        paymentStatus: "PAID",
      });

      expect(
        confirmOrderPayment(
          { ...baseOrder, paymentMethod: "COD", orderStatus: "PENDING", paymentStatus: "UNPAID" },
          { userId: "staff-1", role: "staff" }
        )
      ).toEqual({
        orderStatus: "CONFIRMED",
        paymentStatus: "PAID",
      });

      expect(
        confirmOrderPayment(
          { ...baseOrder, paymentMethod: "COD", orderStatus: "SHIPPING", paymentStatus: "UNPAID" },
          { userId: "staff-1", role: "staff" }
        )
      ).toEqual({
        orderStatus: "SHIPPING",
        paymentStatus: "PAID",
      });

      expect(() =>
        confirmOrderPayment(baseOrder, { userId: "buyer-1", role: "customer" })
      ).toThrow(PaymentConfirmationAuthError);
      expect(() => confirmOrderPayment(baseOrder, null as never)).toThrow(PaymentConfirmationAuthError);
      expect(() =>
        confirmOrderPayment(baseOrder, { userId: " ", role: "admin" })
      ).toThrow(PaymentConfirmationAuthError);

      expect(() =>
        confirmOrderPayment(
          { ...baseOrder, orderStatus: "CANCELLED" },
          { userId: "admin-1", role: "admin" }
        )
      ).toThrow(PaymentConfirmationTransitionError);

      expect(() =>
        confirmOrderPayment(
          { ...baseOrder, paymentStatus: "PAID" },
          { userId: "admin-1", role: "admin" }
        )
      ).toThrow(PaymentConfirmationTransitionError);

      expect(() =>
        confirmOrderPayment(
          { ...baseOrder, paymentStatus: "REFUNDED" },
          { userId: "admin-1", role: "admin" }
        )
      ).toThrow(PaymentConfirmationTransitionError);

      setPaymentConfirmationAdapterForTest({
        confirmOrderPayment() {
          return { orderStatus: "DELIVERED", paymentStatus: "PAID" };
        },
      });
      expect(
        confirmOrderPayment(baseOrder, { userId: "buyer-1", role: "customer" })
      ).toEqual({ orderStatus: "DELIVERED", paymentStatus: "PAID" });
    });
  });
});
