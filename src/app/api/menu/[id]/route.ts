import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readBearerToken, verifyStaffToken } from "@/lib/staff";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    if (!verifyStaffToken(readBearerToken(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await props.params;
    const body = await req.json();
    const { name, description, price, image, categoryKey, isActive } = body;

    const dataToUpdate: any = {};
    if (name !== undefined) dataToUpdate.name = name;
    if (description !== undefined) dataToUpdate.description = description;
    if (price !== undefined) dataToUpdate.price = Number(price);
    if (image !== undefined) dataToUpdate.image = image;
    if (isActive !== undefined) dataToUpdate.isActive = isActive;

    if (categoryKey !== undefined) {
      const category = await db.category.findUnique({
        where: { key: categoryKey },
      });
      if (!category) {
        return NextResponse.json({ error: "Category not found" }, { status: 400 });
      }
      dataToUpdate.categoryId = category.id;
    }

    const updatedProduct = await db.product.update({
      where: { id },
      data: dataToUpdate,
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      id: updatedProduct.id,
      name: updatedProduct.name,
      description: updatedProduct.description,
      price: updatedProduct.price,
      image: updatedProduct.image,
      category: updatedProduct.category.key,
      isActive: updatedProduct.isActive,
    });
  } catch (err) {
    console.error("Failed to update product:", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    if (!verifyStaffToken(readBearerToken(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await props.params;
    // Soft delete: mark as inactive instead of deleting to preserve order history
    await db.product.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Failed to delete product:", err);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
