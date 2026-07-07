// GET /api/orders/stream — Server-Sent Events feed of active orders.
//
// Replaces client-side polling (`setInterval` + fetch every 4s) with a single
// long-lived connection per kitchen device. Internally this still checks the
// database on an interval (Vercel serverless functions can't hold a Postgres
// LISTEN/NOTIFY connection open indefinitely), but only pushes a payload to
// the client when the active-order set actually changed — so on a quiet
// kitchen there's far less network chatter than the old approach, and updates
// still land within ~1.5s of a change instead of up to 4s.
//
// Vercel note: serverless function invocations have a maximum duration
// (`maxDuration` below). When that's hit we cleanly end the stream; the
// browser's native EventSource reconnects automatically, so from the user's
// perspective it's seamless — just make sure `maxDuration` stays comfortably
// under your plan's hard limit (Hobby: 60s max with Fluid Compute enabled,
// Pro: up to 300s).

import { db } from "@/lib/db";
import { toOrderDTO } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 55; // seconds — stay under Vercel's function limit

const CHECK_INTERVAL_MS = 1500;
const HEARTBEAT_MS = 15000;
const STREAM_LIFETIME_MS = 50000; // end a bit before maxDuration to close cleanly

export async function GET() {
  const encoder = new TextEncoder();
  let closed = false;
  let checkTimer: ReturnType<typeof setInterval> | undefined;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let lifetimeTimer: ReturnType<typeof setTimeout> | undefined;

  const cleanup = () => {
    closed = true;
    clearInterval(checkTimer);
    clearInterval(heartbeatTimer);
    clearTimeout(lifetimeTimer);
  };

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          cleanup();
        }
      };

      let lastSnapshot = "";

      const check = async () => {
        if (closed) return;
        try {
          const rows = await db.order.findMany({
            where: { status: { in: ["new", "prep", "ready"] } },
            orderBy: { createdAt: "desc" },
          });
          const orders = rows.map(toOrderDTO);
          const snapshot = JSON.stringify(orders);
          if (snapshot !== lastSnapshot) {
            lastSnapshot = snapshot;
            send("orders", orders);
          }
        } catch {
          send("error", { message: "Impossible de charger les commandes." });
        }
      };

      // Send an initial payload immediately so the UI isn't blank on connect.
      await check();

      checkTimer = setInterval(check, CHECK_INTERVAL_MS);
      heartbeatTimer = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          cleanup();
        }
      }, HEARTBEAT_MS);
      lifetimeTimer = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }, STREAM_LIFETIME_MS);
    },
    cancel() {
      // Fired when the client disconnects (tab closed, navigation, etc.) —
      // stop hitting the database for a stream nobody is listening to.
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // disable proxy buffering (nginx-style proxies)
    },
  });
}
