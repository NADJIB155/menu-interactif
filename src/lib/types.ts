// Shared domain types for Swedish House.
// These mirror the Prisma Order model but use a typed `status` union and a
// structured `items` array (the DB stores items as a JSON string because
// SQLite has no native list type — see src/lib/orders.ts for (de)serialization).

export type OrderStatus = "new" | "prep" | "ready" | "done";

export const ORDER_STATUSES: OrderStatus[] = ["new", "prep", "ready", "done"];

export interface OrderItem {
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  status: OrderStatus;
  total: number;
  note: string | null;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

// Menu catalog
export type ProductCategory = "patisseries" | "cafes" | "sale" | "pet";

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // in DZD (Algerian Dinar)
  image: string;
  category: ProductCategory;
}

// Shape accepted by the create-order API.
export interface NewOrderPayload {
  tableId: string;
  items: OrderItem[];
  note?: string;
}
