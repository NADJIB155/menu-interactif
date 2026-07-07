// Client/server formatting helpers.
//
// Review fix #8: instead of storing a hand-built `HH:mm` string on each order
// (which drifts from the real creation moment), the kitchen derives the time
// from `createdAt`. These helpers centralize that derivation.

import type { OrderStatus } from "./types";

/** "14:05" — order placement time derived from an ISO timestamp. */
export function formatOrderTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

/** Elapsed minutes since the order was placed, floored. */
export function minutesSince(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
}

/** "Il y a 3 min" / "À l'instant" relative label. */
export function relativeSince(iso: string): string {
  const m = minutesSince(iso);
  if (m < 1) return "À l'instant";
  if (m < 60) return `Il y a ${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `Il y a ${h}h${String(rem).padStart(2, "0")}` : `Il y a ${h}h`;
}

export const STATUS_META: Record<
  OrderStatus,
  { label: string; tone: string; dot: string }
> = {
  new: { label: "Nouveau", tone: "bg-red-500 text-white", dot: "bg-red-500" },
  prep: { label: "En préparation", tone: "bg-orange-500 text-white", dot: "bg-orange-500" },
  ready: { label: "Prêt", tone: "bg-emerald-500 text-white", dot: "bg-emerald-500" },
  done: { label: "Terminé", tone: "bg-zinc-400 text-white", dot: "bg-zinc-400" },
};

export function formatDZD(value: number): string {
  return `${value.toLocaleString("fr-FR")} DZD`;
}
