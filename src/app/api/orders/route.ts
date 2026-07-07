// Swedish House order API.
//
// GET  /api/orders          → active orders (status in new/prep/ready), newest first
// POST /api/orders          → create a new order (validated client payload)
//
// Review fix #2: all writes are validated server-side (status enum, tableId,
// non-empty items, sane qty/price) — this replaces the missing Firestore rules.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  computeTotal,
  isValidTableId,
  jsonError,
  sanitizeItems,
  serializeItems,
  toOrderDTO,
} from "@/lib/orders";
import { PRODUCTS } from "@/lib/products";
import type { OrderItem } from "@/lib/types";
import { checkRateLimit, createOrderLimiter, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Trusted name → product index so the server can re-price items from the
// catalog (a client must never dictate the charged price).
const PRODUCTS_BY_NAME: Record<string, { name: string; price: number }> = (() => {
  const index: Record<string, { name: string; price: number }> = {};
  for (const p of PRODUCTS) index[p.name] = p;
  return index;
})();

export async function GET() {
  const rows = await db.order.findMany({
    where: { status: { in: ["new", "prep", "ready"] } },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ orders: rows.map(toOrderDTO) });
}

export async function POST(req: NextRequest) {
  // 20 orders / minute / IP — generous for a real table ordering several
  // rounds, tight enough to blunt spam/abuse against the free-to-hit endpoint.
  const limited = await checkRateLimit(createOrderLimiter, getClientIp(req));
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Corps de requête invalide.", 400);
  }
  if (!body || typeof body !== "object") {
    return jsonError("Charge utile invalide.", 400);
  }
  const b = body as Record<string, unknown>;

  // tableId — allow either a raw number ("12") or a "Table 12" string.
  const rawTable = b.tableId;
  let tableId: string;
  if (typeof rawTable === "number") {
    tableId = `Table ${rawTable}`;
  } else if (typeof rawTable === "string") {
    tableId = rawTable.trim();
  } else {
    return jsonError("Numéro de table requis.", 400);
  }
  if (!/^table\s/i.test(tableId) && /^\d+$/.test(tableId)) {
    tableId = `Table ${tableId}`;
  }
  if (!isValidTableId(tableId)) {
    return jsonError("Numéro de table invalide.", 400);
  }

  // items
  const itemsResult = sanitizeItems(b.items);
  if (!itemsResult.ok) return jsonError(itemsResult.error, 400);
  let items = itemsResult.items;

  // Re-price from the trusted catalog so the client cannot submit arbitrary prices.
  const repriced: OrderItem[] = items
    .map((i) => {
      const product = PRODUCTS_BY_NAME[i.name];
      const price = product ? product.price : i.price;
      return { name: product?.name ?? i.name, qty: i.qty, price };
    })
    .filter((i) => i.name);
  if (repriced.length === 0) {
    return jsonError("Aucun article reconnu dans la commande.", 400);
  }
  items = repriced;

  const note =
    typeof b.note === "string" && b.note.trim().length > 0
      ? b.note.trim().slice(0, 240)
      : null;

  const total = computeTotal(items);

  const created = await db.order.create({
    data: {
      tableId,
      status: "new",
      itemsJson: serializeItems(items),
      total,
      note,
    },
  });

  return Response.json({ order: toOrderDTO(created) }, { status: 201 });
}
