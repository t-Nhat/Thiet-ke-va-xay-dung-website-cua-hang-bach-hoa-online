import {
  CATALOG_PRODUCTS,
  FLASH_SALE_PRODUCTS,
  NOODLE_PRODUCTS,
} from "@/data/mockData";
import type { DbExecutor } from "@/lib/db/client";
import type { Product, ProductVariant, StoreProduct } from "@/types/product";

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    original_price INTEGER,
    discount_percent INTEGER,
    sold_count INTEGER NOT NULL DEFAULT 0,
    total_stock INTEGER NOT NULL DEFAULT 0,
    stock INTEGER NOT NULL DEFAULT 0,
    image TEXT NOT NULL,
    category TEXT,
    brand TEXT,
    sku TEXT,
    description TEXT,
    unit TEXT,
    default_unit TEXT,
    variants JSONB NOT NULL DEFAULT '[]',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS order_stock_reservations (
    order_table TEXT NOT NULL, order_id TEXT NOT NULL, lines JSONB NOT NULL,
    PRIMARY KEY (order_table, order_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products (category)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_code TEXT NOT NULL UNIQUE,
    buyer_id TEXT NOT NULL,
    recipient_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    note TEXT,
    payment_method TEXT NOT NULL,
    order_status TEXT NOT NULL,
    payment_status TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    shipping_fee INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL,
    voucher_code TEXT,
    bank_transfer_info JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON orders (buyer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    product_slug TEXT NOT NULL,
    product_name TEXT NOT NULL,
    product_image TEXT,
    unit TEXT NOT NULL,
    unit_label TEXT NOT NULL,
    unit_price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    line_total INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id)`,
  `CREATE TABLE IF NOT EXISTS product_reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_id TEXT,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON product_reviews (product_id)`,
];

const schemaPromises = new WeakMap<DbExecutor, Promise<void>>();
const seededExecutors = new WeakSet<DbExecutor>();

export function toVietnameseSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const HAO_HAO_DESCRIPTION =
  "Mì Hảo Hảo tôm chua cay là sản phẩm mì ăn liền quốc dân được hàng triệu gia đình Việt Nam tin dùng. Sản phẩm được sản xuất theo công nghệ Nhật Bản hiện đại của tập đoàn Acecook Việt Nam, sợi mì dai ngon vàng óng hòa quyện cùng hương vị tôm chua cay đậm đà.";

function buildDefaultSeedProducts(): StoreProduct[] {
  const flashSaleByName = new Map<string, Product>();
  for (const fs of FLASH_SALE_PRODUCTS) {
    flashSaleByName.set(fs.name, fs);
  }

  const seeded: StoreProduct[] = [];

  for (const noodle of NOODLE_PRODUCTS) {
    if (noodle.id === "n-1") {
      const canonicalVariants: ProductVariant[] = [
        {
          unit: "goi",
          label: "Gói 75g",
          price: 5000,
          originalPrice: 5500,
          stock: 100,
          multiplier: 1,
        },
        {
          unit: "thung",
          label: "Thùng 30 gói",
          price: 145000,
          originalPrice: 155000,
          stock: 25,
          multiplier: 30,
        },
      ];
      seeded.push({
        ...noodle,
        id: "sp-hao-hao",
        slug: "mi-hao-hao-tom-chua-cay-goi-75g",
        price: 5000,
        originalPrice: 5500,
        discountPercent: 10,
        soldCount: 38,
        totalStock: 100,
        stock: 100,
        category: noodle.category ?? "Mì, cháo, phở, bún ăn liền",
        brand: "ACECOOK",
        sku: "SP0096",
        description: HAO_HAO_DESCRIPTION,
        unit: "goi",
        defaultUnit: "goi",
        variants: canonicalVariants,
        isActive: true,
      });
      continue;
    }

    const fsMatch = flashSaleByName.get(noodle.name);
    const stock = noodle.stock ?? 50;
    const slug = noodle.slug ?? toVietnameseSlug(noodle.name);

    seeded.push({
      ...noodle,
      slug,
      originalPrice: noodle.originalPrice ?? fsMatch?.originalPrice,
      discountPercent: noodle.discountPercent ?? fsMatch?.discountPercent,
      soldCount: noodle.soldCount ?? fsMatch?.soldCount ?? 0,
      totalStock: noodle.totalStock ?? fsMatch?.totalStock ?? stock,
      stock,
      category: noodle.category ?? "Mì, cháo, phở, bún ăn liền",
      unit: noodle.defaultUnit ?? noodle.unit ?? "goi",
      defaultUnit: noodle.defaultUnit ?? "goi",
      variants: noodle.variants ?? [
        {
          unit: noodle.defaultUnit ?? "goi",
          label: noodle.unit ?? "Gói",
          price: noodle.price,
          stock,
          multiplier: 1,
        },
      ],
      isActive: true,
    });
  }

  for (const item of CATALOG_PRODUCTS) {
    const stock = item.stock ?? 50;
    const slug = item.slug ?? toVietnameseSlug(item.name);
    seeded.push({
      ...item,
      slug,
      soldCount: item.soldCount ?? 0,
      totalStock: item.totalStock ?? stock,
      stock,
      unit: item.defaultUnit ?? item.unit ?? "default",
      defaultUnit: item.defaultUnit ?? "default",
      variants: item.variants ?? [
        {
          unit: item.defaultUnit ?? "default",
          label: item.unit ?? "Sản phẩm",
          price: item.price,
          stock,
          multiplier: 1,
        },
      ],
      isActive: true,
    });
  }

  return seeded;
}

export const DEFAULT_SEED_PRODUCTS: readonly StoreProduct[] = buildDefaultSeedProducts();

export async function ensureSchema(db: DbExecutor): Promise<void> {
  const existing = schemaPromises.get(db);
  if (existing) {
    return existing;
  }

  const initPromise = (async () => {
    for (const statement of SCHEMA_STATEMENTS) {
      await db.query(statement);
    }
  })().catch((error) => {
    schemaPromises.delete(db);
    throw error;
  });

  schemaPromises.set(db, initPromise);
  return initPromise;
}

export async function seedDefaultProducts(db: DbExecutor): Promise<number> {
  await ensureSchema(db);
  let insertedCount = 0;

  for (const product of DEFAULT_SEED_PRODUCTS) {
    const result = await db.query(
      `INSERT INTO products (
        id, slug, name, price, original_price, discount_percent,
        sold_count, total_stock, stock, image, category, brand, sku,
        description, unit, default_unit, variants, is_active
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17::jsonb, $18
      )
      ON CONFLICT DO NOTHING`,
      [
        product.id,
        product.slug,
        product.name,
        product.price,
        product.originalPrice ?? null,
        product.discountPercent ?? null,
        product.soldCount ?? 0,
        product.totalStock ?? product.stock,
        product.stock,
        product.image,
        product.category ?? null,
        product.brand ?? null,
        product.sku ?? null,
        product.description ?? null,
        product.unit ?? null,
        product.defaultUnit ?? null,
        JSON.stringify(product.variants ?? []),
        product.isActive ?? true,
      ]
    );
    insertedCount += result.rowCount ?? 0;
  }

  return insertedCount;
}

export async function seedProductsIfEmpty(db: DbExecutor): Promise<boolean> {
  await ensureSchema(db);
  if (seededExecutors.has(db)) {
    return false;
  }

  const countResult = await db.query<{ count: string | number }>(
    `SELECT COUNT(*) AS count FROM products`
  );
  const count = Number(countResult.rows[0]?.count ?? 0);

  if (count === 0) {
    await seedDefaultProducts(db);
    seededExecutors.add(db);
    return true;
  }

  seededExecutors.add(db);
  return false;
}

export async function ensureDatabaseReady(db: DbExecutor): Promise<void> {
  await ensureSchema(db);
  await seedProductsIfEmpty(db);
}
