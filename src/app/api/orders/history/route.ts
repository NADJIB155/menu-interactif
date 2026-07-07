// GET /api/orders/history  → completed (status === "done") orders, newest first.
//
// Review fix #10: the original kitchen dashboard had a History tab but no data
// source for completed orders (it only listened to ["new","prep"]). This route
// populates that tab. Requires a staff token so customers can't scrape history.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { jsonError, toOrderDTO } from "@/lib/orders";
import { readBearerToken, verifyStaffToken } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyStaffToken(readBearerToken(req))) {
    return jsonError("Accès refusé — PIN staff requis.", 401);
  }

  const rows = await db.order.findMany({
    where: { status: "done" },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return Response.json({ orders: rows.map(toOrderDTO) });
}
