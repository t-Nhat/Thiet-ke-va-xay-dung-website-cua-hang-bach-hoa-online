BEGIN;

-- Keep Prisma tables distinct from the tables initialized by the SQL repositories.
ALTER TABLE "products" RENAME TO "prisma_products";
ALTER TABLE "orders" RENAME TO "prisma_orders";
ALTER TABLE "order_items" RENAME TO "prisma_order_items";
ALTER TABLE "reviews" RENAME TO "prisma_reviews";
ALTER TABLE "vouchers" RENAME TO "prisma_vouchers";

ALTER TABLE "prisma_products" RENAME CONSTRAINT "products_pkey" TO "prisma_products_pkey";
ALTER TABLE "prisma_products" RENAME CONSTRAINT "products_slug_key" TO "prisma_products_slug_key";
ALTER TABLE "prisma_products" RENAME CONSTRAINT "products_categoryId_fkey" TO "prisma_products_categoryId_fkey";
ALTER INDEX "products_categoryId_idx" RENAME TO "prisma_products_categoryId_idx";

ALTER TABLE "prisma_orders" RENAME CONSTRAINT "orders_pkey" TO "prisma_orders_pkey";
ALTER TABLE "prisma_orders" RENAME CONSTRAINT "orders_code_key" TO "prisma_orders_code_key";
ALTER TABLE "prisma_orders" RENAME CONSTRAINT "orders_userId_fkey" TO "prisma_orders_userId_fkey";
ALTER TABLE "prisma_orders" RENAME CONSTRAINT "orders_voucherId_fkey" TO "prisma_orders_voucherId_fkey";
ALTER INDEX "orders_userId_createdAt_idx" RENAME TO "prisma_orders_userId_createdAt_idx";

ALTER TABLE "prisma_order_items" RENAME CONSTRAINT "order_items_pkey" TO "prisma_order_items_pkey";
ALTER TABLE "prisma_order_items" RENAME CONSTRAINT "order_items_orderId_fkey" TO "prisma_order_items_orderId_fkey";
ALTER TABLE "prisma_order_items" RENAME CONSTRAINT "order_items_productId_fkey" TO "prisma_order_items_productId_fkey";
ALTER INDEX "order_items_orderId_idx" RENAME TO "prisma_order_items_orderId_idx";

ALTER TABLE "prisma_reviews" RENAME CONSTRAINT "reviews_pkey" TO "prisma_reviews_pkey";
ALTER TABLE "prisma_reviews" RENAME CONSTRAINT "reviews_productId_fkey" TO "prisma_reviews_productId_fkey";
ALTER TABLE "prisma_reviews" RENAME CONSTRAINT "reviews_userId_fkey" TO "prisma_reviews_userId_fkey";
ALTER INDEX "reviews_productId_createdAt_idx" RENAME TO "prisma_reviews_productId_createdAt_idx";

ALTER TABLE "prisma_vouchers" RENAME CONSTRAINT "vouchers_pkey" TO "prisma_vouchers_pkey";
ALTER TABLE "prisma_vouchers" RENAME CONSTRAINT "vouchers_code_key" TO "prisma_vouchers_code_key";

COMMIT;
