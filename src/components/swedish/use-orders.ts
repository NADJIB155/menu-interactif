"use client";

// Real-time + polling data hooks for the kitchen dashboard.
//
// Active orders: streamed over Server-Sent Events (/api/orders/stream) so
// updates land in ~1.5s instead of up to 4s, with one long-lived connection
// per device instead of a request every few seconds. The browser's native
// EventSource reconnects automatically on drop (including when the server
// intentionally ends the stream near Vercel's function time limit — see the
// route for details) using exponential backoff, so no manual retry logic is
// needed here. A short-poll fallback kicks in only if SSE itself fails to
// deliver anything at all (e.g. a restrictive proxy blocking it).
//
// History tab: still simple polling — it's low-traffic (staff rarely sit on
// that tab) so a dedicated stream isn't worth the complexity there.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Order } from "@/lib/types";
import { authedFetch } from "./use-staff-auth";

const POLL_MS = 8000;
const FALLBACK_AFTER_MS = 6000; // if SSE hasn't delivered anything by then, fall back to polling

async function fetchActive(): Promise<Order[]> {
  const res = await fetch("/api/orders", { cache: "no-store" });
  if (!res.ok) throw new Error("fetch-active-failed");
  const data = (await res.json()) as { orders: Order[] };
  return data.orders;
}

async function fetchHistory(): Promise<Order[]> {
  const res = await authedFetch("/api/orders/history");
  if (!res.ok) throw new Error("fetch-history-failed");
  const data = (await res.json()) as { orders: Order[] };
  return data.orders;
}

/** Active orders (new/prep/ready), streamed live via SSE with a polling fallback. */
export function useActiveOrders(enabled: boolean) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sseWorking, setSseWorking] = useState(true);
  const gotFirstMessage = useRef(false);

  // Manual refresh — used by the polling fallback, and safe to expose for a
  // pull-to-refresh style UX if needed later.
  const refresh = useCallback(async () => {
    try {
      const next = await fetchActive();
      setOrders(next);
      setError(null);
    } catch {
      setError("Impossible de charger les commandes.");
    } finally {
      setLoading(false);
    }
  }, []);

  // SSE connection.
  useEffect(() => {
    if (!enabled) return;
    gotFirstMessage.current = false;

    const es = new EventSource("/api/orders/stream");

    const fallbackTimer = setTimeout(() => {
      if (!gotFirstMessage.current) setSseWorking(false);
    }, FALLBACK_AFTER_MS);

    es.addEventListener("orders", (evt) => {
      gotFirstMessage.current = true;
      setSseWorking(true);
      clearTimeout(fallbackTimer);
      try {
        const next = JSON.parse((evt as MessageEvent).data) as Order[];
        setOrders(next);
        setError(null);
      } catch {
        /* ignore a malformed frame — the next one will correct it */
      } finally {
        setLoading(false);
      }
    });

    // EventSource retries automatically on transport errors (including the
    // server intentionally closing the stream); nothing to do here beyond
    // letting the fallback timer above catch a connection that never works.
    es.onerror = () => {};

    return () => {
      clearTimeout(fallbackTimer);
      es.close();
    };
  }, [enabled]);

  // Polling fallback — only active if SSE hasn't proven itself working.
  useEffect(() => {
    if (!enabled || sseWorking) return;
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [enabled, sseWorking, refresh]);

  return { orders, loading, error, refresh };
}

/** Completed orders for the History tab — polled every 16s (low-traffic tab). */
export function useOrderHistory(enabled: boolean) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchHistory();
      setOrders(next);
      setError(null);
    } catch {
      setError("Impossible de charger l'historique.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    const id = setInterval(refresh, POLL_MS * 2);
    return () => clearInterval(id);
  }, [enabled, refresh]);

  return { orders, loading, error, refresh };
}
