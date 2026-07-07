// PATCH /api/orders/[id]  → update an order's status.
//
// Requires a valid staff Bearer token (fix #13 — kitchen mutations are gated).
// Validates the target status against the enum (fix #2).
//
// Allowed transitions are not artificially restricted: the kitchen can move an
// order forward (new → prep → ready → done) or pull one back if needed.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isValidStatus, jsonError, toOrderDTO } from "@/lib/orders";
import { readBearerToken, verifyStaffToken } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Auth gate.
  if (!verifyStaffToken(readBearerToken(req))) {
    return jsonError("Accès refusé — PIN staff requis.", 401);
  }

  const { id } = await params;
  if (!id) return jsonError("Identifiant de commande manquant.", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Corps de requête invalide.", 400);
  }
  const b = (body || {}) as Record<string, unknown>;
  if (!isValidStatus(b.status)) {
    return jsonError(
      "Statut invalide. Valeurs attendues : new, prep, ready, done.",
      400,
    );
  }

  const existing = await db.order.findUnique({ where: { id } });
  if (!existing) return jsonError("Commande introuvable.", 404);

  const updated = await db.order.update({
    where: { id },
    data: { status: b.status },
  });

  return Response.json({ order: toOrderDTO(updated) });
}
