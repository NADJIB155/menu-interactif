// GET /api/health — for external uptime monitors (UptimeRobot, BetterStack,
// Vercel's own monitoring, etc). Confirms the app is up AND the database is
// actually reachable, since a "server responds" check alone wouldn't catch
// a bad DATABASE_URL after a Postgres provider migration/rotation.

import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "up", time: new Date().toISOString() });
  } catch (err) {
    return Response.json(
      {
        status: "error",
        db: "down",
        time: new Date().toISOString(),
        message: err instanceof Error ? err.message : "unknown error",
      },
      { status: 503 },
    );
  }
}
