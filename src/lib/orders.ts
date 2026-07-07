// Server-side order helpers: validation, (de)serialization, mapping.
//
// Review fix #2 (no Firebase security rules): in a Next.js + Prisma stack the
// "rules" live here as explicit validation. Every write path validates:
//   - status is one of the allowed enum values
//   - tableId is a non-empty, sane string
//   - items is a non-empty array of { name, qty>0, price>=0 }
// Kitchen mutations additionally require a valid staff PIN (see src/lib/staff.ts).

import type { Order, OrderItem, OrderStatus } from "./types";
import { ORDER_STATUSES } from "./types";
import type { Order as PrismaOrder } from "@prisma/client";

export function isValidStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as string[]).includes(value);
}

export function isValidTableId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  // "Table 12", "12", "Terrasse 3" — letters/digits/spaces, 1–24 chars
  return trimmed.length >= 1 && trimmed.length <= 24 && /^[A-Za-zÀ-ÿ0-9 ]+$/.test(trimmed);
}

export function sanitizeItems(input: unknown): { ok: true; items: OrderItem[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: "La commande doit contenir au moins un article." };
  }
  const items: OrderItem[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") {
      return { ok: false, error: "Article invalide." };
    }
    const r = raw as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.trim() : "";
    const qty = typeof r.qty === "number" ? r.qty : Number(r.qty);
    const price = typeof r.price === "number" ? r.price : Number(r.price);
    if (!name || name.length > 60) {
      return { ok: false, error: "Nom d'article invalide." };
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 99) {
      return { ok: false, error: `Quantité invalide pour « ${name} ».` };
    }
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return { ok: false, error: `Prix invalide pour « ${name} ».` };
    }
    items.push({ name, qty: Math.floor(qty), price: Math.round(price) });
  }
  return { ok: true, items };
}

export function computeTotal(items: OrderItem[]): number {
  return items.reduce((sum, i) => sum + i.qty * i.price, 0);
}

// Serialize line items to a JSON string for the SQLite `itemsJson` column.
export function serializeItems(items: OrderItem[]): string {
  return JSON.stringify(items);
}

export function deserializeItems(json: string): OrderItem[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is OrderItem =>
        i && typeof i.name === "string" && typeof i.qty === "number" && typeof i.price === "number",
    );
  } catch {
    return [];
  }
}

// Map a Prisma row to the public API Order shape.
// Review fix #8: there is no separate `time` field — the kitchen derives the
// order time from `createdAt` (see src/lib/format.ts formatOrderTime).
export function toOrderDTO(row: PrismaOrder): Order {
  return {
    id: row.id,
    tableId: row.tableId,
    items: deserializeItems(row.itemsJson),
    status: (isValidStatus(row.status) ? row.status : "new"),
    total: row.total,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
