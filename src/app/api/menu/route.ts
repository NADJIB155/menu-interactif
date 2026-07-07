import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readBearerToken, verifyStaffToken } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await db.category.findMany({
      orderBy: { sortOrder: "asc" },
    });

    const products = await db.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedProducts = products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      image: p.image,
      category: p.category.key,
    }));

    return NextResponse.json({ categories, products: formattedProducts });
  } catch (err) {
    console.error("Failed to fetch menu:", err);
    return NextResponse.json({ error: "Failed to fetch menu" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!verifyStaffToken(readBearerToken(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { name, description, price, image, categoryKey } = body;

    if (!name || !price || !categoryKey) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const category = await db.category.findUnique({
      where: { key: categoryKey },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 400 });
    }

    const newProduct = await db.product.create({
      data: {
        name,
        description: description || "",
        price: Number(price),
        image: image || "",
        categoryId: category.id,
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      id: newProduct.id,
      name: newProduct.name,
      description: newProduct.description,
      price: newProduct.price,
      image: newProduct.image,
      category: newProduct.category.key,
    });
  } catch (err) {
    console.error("Failed to create product:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
