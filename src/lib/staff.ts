// Staff authentication for the Kitchen Dashboard.
//
// Review fix #13 (no auth on the kitchen dashboard): the kitchen view is gated
// behind a PIN. The PIN is read from the STAFF_PIN env var (fix #1 — secrets
// live in environment variables, never hardcoded).
//
// This is a lightweight gate appropriate for a small café staff device, not a
// replacement for full user accounts. The PIN is verified server-side here and
// the client receives a short-lived signed token (HMAC) it must replay on
// every mutating request.

import { createHmac, timingSafeEqual } from "crypto";

const STAFF_PIN = process.env.STAFF_PIN || "2468";
// Token signing secret — falls back to the PIN only outside production, so a
// single env var is enough for local dev. In production this fallback is
// refused below: reusing the PIN as the signing secret means anyone who
// brute-forces the (short, numeric) PIN can also forge session tokens.
const TOKEN_SECRET = process.env.STAFF_TOKEN_SECRET || STAFF_PIN;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

// Fail fast on boot rather than silently serving an insecure deployment.
// This runs once per server instance (module is imported once), so it costs
// nothing at request time.
if (process.env.NODE_ENV === "production") {
  const problems: string[] = [];
  if (!process.env.STAFF_PIN) {
    problems.push('STAFF_PIN is not set (falling back to the public default "2468").');
  }
  if (!process.env.STAFF_TOKEN_SECRET) {
    problems.push(
      "STAFF_TOKEN_SECRET is not set (falling back to STAFF_PIN — this lets anyone who guesses the PIN also forge staff tokens).",
    );
  } else if (process.env.STAFF_TOKEN_SECRET === process.env.STAFF_PIN) {
    problems.push("STAFF_TOKEN_SECRET must not be equal to STAFF_PIN.");
  } else if (process.env.STAFF_TOKEN_SECRET.length < 16) {
    problems.push("STAFF_TOKEN_SECRET is too short — use `openssl rand -hex 32` to generate one.");
  }
  if (problems.length > 0) {
    throw new Error(
      `Refusing to start in production with insecure staff auth config:\n- ${problems.join("\n- ")}\n` +
        `Set these in your host's environment variables (see .env.example).`,
    );
  }
}

function b64url(input: string | Buffer) {
  return Buffer.from(input).toString("base64url");
}

function sign(payload: string) {
  return createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
}

/** Constant-time PIN comparison. */
export function verifyPin(pin: string): boolean {
  const a = Buffer.from(String(pin));
  const b = Buffer.from(STAFF_PIN);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Issue a staff session token (base64url JSON payload + HMAC signature). */
export function issueStaffToken(): string {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = b64url(JSON.stringify({ role: "staff", expiresAt }));
  return `${payload}.${sign(payload)}`;
}

/** Validate a staff token. Returns true only if signature + expiry check out. */
export function verifyStaffToken(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  if (!timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof decoded.expiresAt === "number" && decoded.expiresAt > Date.now();
  } catch {
    return false;
  }
}

/** Read a Bearer token from an incoming Request. */
export function readBearerToken(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (!auth) return null;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}
