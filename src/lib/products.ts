// Swedish House menu catalog.
//
// Review fix #4: the original app defined a "pet" category but shipped zero
// products for it, producing a broken empty state. We now ship real pet items
// (dog biscuits + a dog-friendly "pupcake") so the category is meaningful.
//
// Review fix #11: `Product.category` keeps "pet" in the union now that real
// products use it, keeping the type accurate.

import type { Product, ProductCategory } from "./types";

export interface CategoryMeta {
  key: ProductCategory;
  label: string;
  emoji: string;
  blurb: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "patisseries", label: "Pâtisseries", emoji: "🥐", blurb: "Friandises suédoises" },
  { key: "cafes", label: "Cafés", emoji: "☕", blurb: "Le rituel fika" },
  { key: "sale", label: "Salé", emoji: "🥪", blurb: "Tartines & plats" },
  { key: "pet", label: "Pet", emoji: "🐾", blurb: "Pour vos compagnons" },
];

export const PRODUCTS: Product[] = [
  // — Pâtisseries —
  {
    id: "kanelbulle",
    name: "Kanelbulle",
    description: "Brioche suédoise traditionnelle à la cannelle, parsemée de sucre perlé.",
    price: 350,
    image: "/products/kanelbulle.png",
    category: "patisseries",
  },
  {
    id: "princess-cake",
    name: "Prinsesstårta",
    description: "Gâteau princesse au dôme de pâte d'amande verte et crème vanille.",
    price: 450,
    image: "/products/princess-cake.png",
    category: "patisseries",
  },
  {
    id: "cardamom-bun",
    name: "Kardemummabulle",
    description: "Brioche torsadée à la cardamome, parfum doux et réconfortant.",
    price: 380,
    image: "/products/cardamom-bun.png",
    category: "patisseries",
  },
  // — Cafés —
  {
    id: "fika-coffee",
    name: "Fika Coffee",
    description: "Café filtre artisanal, le moment de détente traditionnel suédois.",
    price: 400,
    image: "/products/fika-coffee.png",
    category: "cafes",
  },
  {
    id: "oat-latte",
    name: "Oat Latte",
    description: "Latte onctueux au lait d'avoine sur un espresso corsé.",
    price: 420,
    image: "/products/oat-latte.png",
    category: "cafes",
  },
  // — Salé —
  {
    id: "salmon-toast",
    name: "Smörrebröd Saumon",
    description: "Tartine de pain noir, saumon frais, aneth et citron.",
    price: 750,
    image: "/products/salmon-toast.png",
    category: "sale",
  },
  {
    id: "meatballs",
    name: "Köttbullar",
    description: "Boulettes de viande suédoises, sauce crème, purée et airelles.",
    price: 850,
    image: "/products/meatballs.png",
    category: "sale",
  },
  // — Pet (fix #4: real products instead of an empty category) —
  {
    id: "dog-biscuits",
    name: "Croquettes Fika",
    description: "Biscuits artisanaux pour chiens, farine d'avoine & œuf. 100% sans sucre.",
    price: 250,
    image: "/products/dog-biscuits.png",
    category: "pet",
  },
  {
    id: "pupcake",
    name: "Pupcake",
    description: "Mini-gâteau pour chien, glaçage beurre de cacahuète, garni d'un biscuit.",
    price: 300,
    image: "/products/pupcake.png",
    category: "pet",
  },
];

export function productsByCategory(cat: ProductCategory): Product[] {
  return PRODUCTS.filter((p) => p.category === cat);
}

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}
