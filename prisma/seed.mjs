import { PrismaClient } from "@prisma/client";
import products from "./products.json" with { type: "json" };
import { hashPassword } from "../src/lib/db/password.mjs";

const db = new PrismaClient();
function categorySlug(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function seed() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email || password) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 8 || password.length > 128) {
      throw new Error("Điền ADMIN_EMAIL hợp lệ và ADMIN_PASSWORD dài từ 8 đến 128 ký tự.");
    }
  }
  const passwordHash = password ? await hashPassword(password) : undefined;
  await db.$transaction(async tx => {
    if (email && passwordHash) {
      const user = await tx.user.upsert({ where: { email }, update: {},
        create: { email, passwordHash, name: "Quản trị viên", phone: "", role: "ADMIN" } });
      if (user.role !== "ADMIN") throw new Error("Email admin trùng với tài khoản khách hàng.");
    }
    for (const name of new Set(products.map(product => product.category))) {
      const category = await tx.category.upsert({
        where: { slug: categorySlug(name) }, update: {}, create: { name, slug: categorySlug(name) },
      });
      for (const { category: group, ...product } of products) {
        if (group !== name) continue;
        await tx.product.upsert({ where: { id: product.id }, update: {},
          create: { ...product, slug: product.id, categoryId: category.id, totalStock: product.totalStock ?? 30 } });
      }
    }
  }, { timeout: 30000 });
}

try {
  await seed();
  console.log("Đã nạp danh mục và sản phẩm mẫu.");
} finally {
  await db.$disconnect();
}
