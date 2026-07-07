import { useState, useEffect } from "react";
import type { Product } from "@/lib/types";

export interface CategoryMeta {
  id: string;
  key: string;
  label: string;
  emoji: string;
  blurb: string;
}

export function useMenu() {
  const [categories, setCategories] = useState<CategoryMeta[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMenu = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/menu");
      if (!res.ok) throw new Error("Failed to fetch menu");
      const data = await res.json();
      setCategories(data.categories);
      setProducts(data.products);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  return { categories, products, isLoading, error, refresh: fetchMenu };
}
