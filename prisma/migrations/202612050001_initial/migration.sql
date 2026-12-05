BEGIN;

CREATE TYPE "Role" AS ENUM ('CUSTOMER','ADMIN');
CREATE TYPE "PaymentMethod" AS ENUM ('COD','BANK_TRANSFER');
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID','PAID');
CREATE TYPE "OrderStatus" AS ENUM ('PENDING','SHIPPING','COMPLETED','CANCELLED');
CREATE TYPE "DiscountType" AS ENUM ('FIXED','PERCENT');

CREATE TABLE "users" (
  "id" TEXT PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "passwordHash" TEXT NOT NULL,
  "name" TEXT NOT NULL, "phone" TEXT NOT NULL, "address" TEXT, "birthDate" DATE,
  "role" "Role" NOT NULL DEFAULT 'CUSTOMER'
);
CREATE TABLE "sessions" (
  "tokenHash" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "users" ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

CREATE TABLE "categories" (
  "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL UNIQUE, "slug" TEXT NOT NULL UNIQUE
);
CREATE TABLE "products" (
  "id" TEXT PRIMARY KEY, "slug" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL,
  "price" INTEGER NOT NULL CHECK ("price" >= 0), "originalPrice" INTEGER CHECK ("originalPrice" >= 0),
  "discountPercent" INTEGER CHECK ("discountPercent" BETWEEN 0 AND 100),
  "soldCount" INTEGER NOT NULL DEFAULT 0 CHECK ("soldCount" >= 0),
  "totalStock" INTEGER NOT NULL DEFAULT 0 CHECK ("totalStock" >= 0),
  "image" TEXT NOT NULL, "unit" TEXT,
  "categoryId" TEXT NOT NULL REFERENCES "categories" ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "products_categoryId_idx" ON "products"("categoryId");

CREATE TABLE "vouchers" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL UNIQUE, "type" "DiscountType" NOT NULL,
  "value" INTEGER NOT NULL CHECK ("value" > 0 AND ("type" <> 'PERCENT' OR "value" <= 100)),
  "minOrder" INTEGER NOT NULL DEFAULT 0 CHECK ("minOrder" >= 0),
  "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true, CHECK ("expiresAt" > "startsAt")
);
CREATE TABLE "orders" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL UNIQUE,
  "userId" TEXT REFERENCES "users" ON DELETE SET NULL ON UPDATE CASCADE,
  "recipient" TEXT NOT NULL, "phone" TEXT NOT NULL, "address" TEXT NOT NULL,
  "total" INTEGER NOT NULL CHECK ("total" >= 0),
  "discount" INTEGER NOT NULL DEFAULT 0 CHECK ("discount" >= 0),
  "voucherId" TEXT REFERENCES "vouchers" ON DELETE SET NULL ON UPDATE CASCADE,
  "paymentMethod" "PaymentMethod" NOT NULL, "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "status" "OrderStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "orders_userId_createdAt_idx" ON "orders"("userId", "createdAt");
CREATE TABLE "order_items" (
  "id" TEXT PRIMARY KEY, "orderId" TEXT NOT NULL REFERENCES "orders" ON DELETE CASCADE ON UPDATE CASCADE,
  "productId" TEXT REFERENCES "products" ON DELETE SET NULL ON UPDATE CASCADE, "productName" TEXT NOT NULL,
  "unitPrice" INTEGER NOT NULL CHECK ("unitPrice" >= 0), "quantity" INTEGER NOT NULL CHECK ("quantity" > 0)
);
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");
CREATE TABLE "reviews" (
  "id" TEXT PRIMARY KEY, "productId" TEXT NOT NULL REFERENCES "products" ON DELETE CASCADE ON UPDATE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "users" ON DELETE CASCADE ON UPDATE CASCADE,
  "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "comment" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "reviews_productId_createdAt_idx" ON "reviews"("productId","createdAt");

COMMIT;
