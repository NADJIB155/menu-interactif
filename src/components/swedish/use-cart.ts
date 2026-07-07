"use client";

// Cart state for the Swedish House menu (see note above — recreated after dir creation).

import { useCallback, useMemo, useState } from "react";
import type { OrderItem, Product } from "@/lib/types";

export interface CartItem extends OrderItem {
  id: string;
}

const STORAGE_KEY = "restaurant-cart";

function loadInitial(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is CartItem =>
        i && typeof i.id === "string" && typeof i.name === "string" &&
        typeof i.qty === "number" && typeof i.price === "number",
    );
  } catch {
    return [];
  }
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(loadInitial);

  // Persist on change (client only).
  useMemo(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  }, [items]);

  const addItem = useCallback((product: Product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, qty: Math.min(99, i.qty + 1) } : i,
        );
      }
      return [
        ...prev,
        { id: product.id, name: product.name, qty: 1, price: product.price },
      ];
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === productId);
      if (!existing) return prev;
      if (existing.qty > 1) {
        return prev.map((i) =>
          i.id === productId ? { ...i, qty: i.qty - 1 } : i,
        );
      }
      return prev.filter((i) => i.id !== productId);
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) return prev.filter((i) => i.id !== productId);
      return prev.map((i) =>
        i.id === productId ? { ...i, qty: Math.min(99, Math.max(1, Math.floor(qty))) } : i,
      );
    });
  }, []);

  const getItemQty = useCallback(
    (productId: string) => items.find((i) => i.id === productId)?.qty || 0,
    [items],
  );

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((s, i) => s + i.qty, 0);
  const totalPrice = items.reduce((s, i) => s + i.qty * i.price, 0);

  const toOrderItems = useCallback((): OrderItem[] => {
    return items.map(({ name, qty, price }) => ({ name, qty, price }));
  }, [items]);

  return {
    items,
    addItem,
    removeItem,
    setQty,
    getItemQty,
    totalItems,
    totalPrice,
    clearCart,
    toOrderItems,
  };
}
