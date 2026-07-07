import { PrismaClient } from "@prisma/client";
import { CATEGORIES, PRODUCTS } from "./src/lib/products";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding categories and products...");

  // 1. Seed Categories
  for (let i = 0; i < CATEGORIES.length; i++) {
    const cat = CATEGORIES[i];
    await prisma.category.upsert({
      where: { key: cat.key },
      update: {
        label: cat.label,
        emoji: cat.emoji,
        blurb: cat.blurb,
        sortOrder: i,
      },
      create: {
        key: cat.key,
        label: cat.label,
        emoji: cat.emoji,
        blurb: cat.blurb,
        sortOrder: i,
      },
    });
  }

  // 2. Fetch created categories to get their IDs
  const dbCategories = await prisma.category.findMany();
  const categoryMap = new Map(dbCategories.map((c) => [c.key, c.id]));

  // 3. Seed Products
  for (const prod of PRODUCTS) {
    const categoryId = categoryMap.get(prod.category);
    if (!categoryId) {
      console.warn(`Category not found for product ${prod.id}, skipping.`);
      continue;
    }

    await prisma.product.upsert({
      where: { id: prod.id },
      update: {
        name: prod.name,
        description: prod.description,
        price: prod.price,
        image: prod.image,
        categoryId,
      },
      create: {
        id: prod.id,
        name: prod.name,
        description: prod.description,
        price: prod.price,
        image: prod.image,
        categoryId,
      },
    });
  }

  console.log("Seeding complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
