// Rate limiting for public write endpoints.
//
// Uses Upstash Redis (serverless-friendly: talks over HTTPS, no persistent
// connection, works fine from Vercel functions). If UPSTASH_REDIS_REST_URL /
// UPSTASH_REDIS_REST_TOKEN aren't set, limiting is disabled with a loud
// console warning — convenient for local dev, but you MUST set these in
// production (staff.ts's boot check does not cover this, since a missing
// rate limiter degrades gracefully rather than being a hard security hole
// by itself — but combined with PIN brute-forcing it matters a lot).

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hasUpstashConfig =
  !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

if (!hasUpstashConfig) {
  const level = process.env.NODE_ENV === "production" ? "ERROR" : "warn";
  console[level === "ERROR" ? "error" : "warn"](
    `[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN not set — rate limiting is DISABLED. ${
      level === "ERROR" ? "This must not ship to production." : "(fine for local dev)"
    }`,
  );
}

const redis = hasUpstashConfig ? Redis.fromEnv() : null;

// Staff PIN attempts: 5 tries per minute per IP. Strict — this is the one
// endpoint that gates the whole kitchen dashboard, and PINs are short.
export const staffVerifyLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "1 m"),
      prefix: "ratelimit:staff-verify",
    })
  : null;

// Order creation: 20 per minute per IP — generous for real customers at a
// busy table ordering multiple rounds, tight enough to blunt spam/abuse.
export const createOrderLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "1 m"),
      prefix: "ratelimit:create-order",
    })
  : null;

/** Best-effort client IP extraction behind Vercel's proxy layer. */
export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

/**
 * Returns `null` if the request is allowed, or a 429 Response if it should
 * be rejected. Passing a `null` limiter (Upstash not configured) always
 * allows the request through.
 */
export async function checkRateLimit(
  limiter: Ratelimit | null,
  identifier: string,
): Promise<Response | null> {
  if (!limiter) return null;
  const { success, reset } = await limiter.limit(identifier);
  if (success) return null;
  const retryAfterSec = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  return Response.json(
    { error: "Trop de tentatives. Réessayez dans un instant." },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}
