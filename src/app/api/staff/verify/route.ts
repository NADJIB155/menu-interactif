// POST /api/staff/verify  → exchange a PIN for a short-lived staff session token.
//
// Review fix #13: the kitchen dashboard is gated. The client collects the PIN,
// posts it here, and receives a signed HMAC token it replays as
// `Authorization: Bearer <token>` on every mutating request.

import { NextRequest } from "next/server";
import { jsonError } from "@/lib/orders";
import { issueStaffToken, verifyPin } from "@/lib/staff";
import { checkRateLimit, getClientIp, staffVerifyLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // 5 PIN attempts / minute / IP — this is the one gate protecting the whole
  // kitchen dashboard, so it's the strictest limit in the app.
  const limited = await checkRateLimit(staffVerifyLimiter, getClientIp(req));
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Corps de requête invalide.", 400);
  }
  const b = (body || {}) as Record<string, unknown>;
  const pin = typeof b.pin === "string" ? b.pin.trim() : "";

  if (!verifyPin(pin)) {
    // Use 401 + a generic message; do not reveal whether the PIN length was wrong.
    return jsonError("PIN incorrect.", 401);
  }

  const token = issueStaffToken();
  return Response.json({ token });
}
