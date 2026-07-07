"use client";

// Swedish House — Kitchen Display System (KDS).
//
// Sections:
//   • PIN gate (fix #13) before any data is shown.
//   • Active tab: New / Prep / Ready columns, with new-order audio alert.
//   • History tab: completed orders from /api/orders/history (fix #10 — the
//     original dashboard had this tab but no data source).
//   • Settings tab: sound toggle, per-table QR generator (fix #12), logout.

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Coffee, Volume2, VolumeX, Clock, CheckCircle2, Receipt, History,
  Settings, ChevronRight, Flame, ChefHat, ArrowLeft, Lock, LogOut,
  QrCode, Copy, Check, UtensilsCrossed, Bell,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatOrderTime, relativeSince, minutesSince, STATUS_META, formatDZD,
} from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { useStaffAuth, authedFetch } from "./use-staff-auth";
import { useActiveOrders, useOrderHistory } from "./use-orders";
import { MenuManagerTab } from "./menu-manager-tab";

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  new: "prep",
  prep: "ready",
  ready: "done",
  done: "done",
};

// Web Audio API new-order chime (carried over from the original).
function useOrderAlert() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playAlert = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const ctx =
        audioCtxRef.current ||
        new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      /* audio unavailable */
    }
  }, [soundEnabled]);

  return { soundEnabled, setSoundEnabled, playAlert };
}

export default function KitchenDashboard({ onExit }: { onExit: () => void }) {
  const auth = useStaffAuth();

  if (!auth.isAuthed) {
    return <PinGate onExit={onExit} onVerify={auth.verify} verifying={auth.verifying} error={auth.error} />;
  }

  return <KitchenApp onExit={onExit} auth={auth} />;
}

// — PIN gate (fix #13) —
function PinGate({
  onExit, onVerify, verifying, error,
}: {
  onExit: () => void;
  onVerify: (pin: string) => Promise<boolean>;
  verifying: boolean;
  error: string | null;
}) {
  const [pin, setPin] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onVerify(pin);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-stone-900 to-stone-800">
      <header className="px-4 py-3 flex items-center">
        <button
          onClick={onExit}
          className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-700/50 transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 -mt-8">
        <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-500/30">
          <Lock className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-white text-center">Espace Cuisine</h2>
        <p className="text-sm text-stone-400 mt-1 text-center max-w-xs">
          Saisissez le PIN staff pour accéder au tableau de bord.
        </p>

        <form onSubmit={submit} className="w-full max-w-xs mt-6">
          <Input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="••••"
            className="text-center text-2xl font-bold tracking-[0.5em] h-14 bg-stone-700/50 border-stone-600 text-white placeholder:text-stone-500 focus-visible:ring-orange-400"
            autoFocus
          />
          {error && (
            <p className="text-red-400 text-xs mt-2 text-center">{error}</p>
          )}
          <Button
            type="submit"
            disabled={pin.length < 3 || verifying}
            className="w-full mt-4 bg-orange-500 hover:bg-orange-600 text-white font-semibold h-12 rounded-xl shadow-md shadow-orange-500/25 disabled:opacity-40"
          >
            {verifying ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>Déverrouiller</>
            )}
          </Button>
          <p className="text-[11px] text-stone-500 text-center mt-3">
            PIN démo : <span className="font-mono text-stone-300">2468</span> (configurable via <code className="text-stone-400">STAFF_PIN</code>)
          </p>
        </form>
      </main>
    </div>
  );
}

// — Main kitchen app —
function KitchenApp({ onExit, auth }: { onExit: () => void; auth: ReturnType<typeof useStaffAuth> }) {
  const [tab, setTab] = useState<"active" | "history" | "menu" | "settings">("active");
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const { soundEnabled, setSoundEnabled, playAlert } = useOrderAlert();
  const { orders, loading, error } = useActiveOrders(true);
  const history = useOrderHistory(tab === "history");
  const previousIds = useRef<string[]>([]);
  const [updatedId, setUpdatedId] = useState<string | null>(null);

  // Clock
  useEffect(() => {
    const id = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // New-order chime
  useEffect(() => {
    const ids = orders.map((o) => o.id);
    const hasNew = ids.some((id) => id && !previousIds.current.includes(id));
    if (hasNew && previousIds.current.length > 0) playAlert();
    previousIds.current = ids.filter(Boolean);
  }, [orders, playAlert]);

  const newOrders = orders.filter((o) => o.status === "new");
  const prepOrders = orders.filter((o) => o.status === "prep");
  const readyOrders = orders.filter((o) => o.status === "ready");

  const advance = async (order: Order) => {
    const next = NEXT_STATUS[order.status];
    if (!next || next === order.status) return;
    setUpdatedId(order.id);
    try {
      await authedFetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
    } catch {
      /* surfaced by polling refresh */
    } finally {
      setTimeout(() => setUpdatedId((id) => (id === order.id ? null : id)), 600);
    }
  };

  const setStatus = async (order: Order, status: OrderStatus) => {
    if (status === order.status) return;
    setUpdatedId(order.id);
    try {
      await authedFetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    } finally {
      setTimeout(() => setUpdatedId((id) => (id === order.id ? null : id)), 600);
    }
  };

  const timeString = currentTime.toLocaleTimeString("fr-FR", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* Header */}
      <header className="bg-white px-4 py-3 shadow-sm border-b border-stone-100">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <button
              onClick={onExit}
              className="w-8 h-8 -ml-1 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100 transition-colors"
              aria-label="Quitter"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center">
              <Coffee className="w-5 h-5 text-white" />
            </div>
            <div className="leading-none">
              <h1 className="text-base font-bold text-orange-600">MON RESTAURANT</h1>
              <p className="text-[10px] text-stone-400 uppercase tracking-wider mt-0.5">KDS Dashboard</p>
            </div>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              soundEnabled ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-500"
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? "Son" : "Muet"}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Kitchen Status</h2>
            <p className="text-[11px] text-stone-400">{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
          </div>
          <span className="text-2xl font-bold text-orange-500 tabular-nums">{timeString}</span>
        </div>
      </header>

      {/* Counters */}
      <div className="px-4 py-3 grid grid-cols-4 gap-2">
        <Counter label="Actives" value={orders.length} tone="bg-orange-500" />
        <Counter label="Nouveaux" value={newOrders.length} tone="bg-red-500" pulse={newOrders.length > 0} />
        <Counter label="En prep" value={prepOrders.length} tone="bg-amber-500" />
        <Counter label="Prêts" value={readyOrders.length} tone="bg-emerald-500" />
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-4 overflow-y-auto">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3 mb-3">
            {error}
          </div>
        )}

        {tab === "active" && (
          <ActiveTab
            loading={loading}
            newOrders={newOrders}
            prepOrders={prepOrders}
            readyOrders={readyOrders}
            updatedId={updatedId}
            onAdvance={advance}
            onSetStatus={setStatus}
          />
        )}

        {tab === "history" && (
          <HistoryTab
            orders={history.orders}
            loading={history.loading}
            error={history.error}
          />
        )}

        {tab === "menu" && <MenuManagerTab />}

        {tab === "settings" && (
          <SettingsTab
            soundEnabled={soundEnabled}
            setSoundEnabled={setSoundEnabled}
            onLogout={auth.logout}
          />
        )}
      </div>

      {/* Bottom nav */}
      <nav className="bg-white border-t border-stone-200 px-4 py-2 sticky bottom-0">
        <div className="flex items-center justify-around max-w-md mx-auto">
          <NavBtn icon={Receipt} label="Active" active={tab === "active"} onClick={() => setTab("active")} />
          <NavBtn icon={History} label="History" active={tab === "history"} onClick={() => setTab("history")} />
          <NavBtn icon={UtensilsCrossed} label="Menu" active={tab === "menu"} onClick={() => setTab("menu")} />
          <NavBtn icon={Settings} label="Settings" active={tab === "settings"} onClick={() => setTab("settings")} />
        </div>
      </nav>
    </div>
  );
}

function Counter({ label, value, tone, pulse }: { label: string; value: number; tone: string; pulse?: boolean }) {
  return (
    <div className={`${tone} text-white rounded-xl px-2 py-2 text-center relative overflow-hidden`}>
      {pulse && (
        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-white rounded-full animate-ping" />
      )}
      <p className="text-[10px] opacity-80 font-medium">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function NavBtn({ icon: Icon, label, active, onClick }: { icon: React.ElementType; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 py-1 px-4 rounded-lg transition-all ${
        active ? "text-orange-500" : "text-stone-400 hover:text-stone-600"
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}

// — Active tab —
function ActiveTab({
  loading, newOrders, prepOrders, readyOrders, updatedId, onAdvance, onSetStatus,
}: {
  loading: boolean;
  newOrders: Order[];
  prepOrders: Order[];
  readyOrders: Order[];
  updatedId: string | null;
  onAdvance: (o: Order) => void;
  onSetStatus: (o: Order, s: OrderStatus) => void;
}) {
  if (loading && newOrders.length + prepOrders.length + readyOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <div className="w-8 h-8 border-2 border-orange-400 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm">Chargement des commandes…</p>
      </div>
    );
  }

  if (newOrders.length + prepOrders.length + readyOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <Clock className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-sm font-medium">En attente d&apos;une commande…</p>
        <p className="text-xs mt-1">Les nouveaux tickets apparaîtront ici en direct.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* New */}
      {newOrders.length > 0 && (
        <section>
          <SectionHeader label="Nouveaux tickets" count={newOrders.length} tone="red" pulsing />
          <div className="space-y-3">
            {newOrders.map((order) => (
              <TicketCard key={order.id} order={order} highlighted updated={updatedId === order.id} onAdvance={onAdvance} onSetStatus={onSetStatus} />
            ))}
          </div>
        </section>
      )}

      {/* Prep */}
      {prepOrders.length > 0 && (
        <section>
          <SectionHeader label="En préparation" count={prepOrders.length} tone="orange" />
          <div className="space-y-2">
            {prepOrders.map((order) => (
              <QueueRow key={order.id} order={order} updated={updatedId === order.id} onAdvance={onAdvance} />
            ))}
          </div>
        </section>
      )}

      {/* Ready */}
      {readyOrders.length > 0 && (
        <section>
          <SectionHeader label="Prêts à servir" count={readyOrders.length} tone="emerald" />
          <div className="space-y-2">
            {readyOrders.map((order) => (
              <QueueRow key={order.id} order={order} ready updated={updatedId === order.id} onAdvance={onAdvance} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({ label, count, tone, pulsing }: { label: string; count: number; tone: "red" | "orange" | "emerald"; pulsing?: boolean }) {
  const toneMap = {
    red: "bg-red-500", orange: "bg-orange-500", emerald: "bg-emerald-500",
  } as const;
  return (
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          {pulsing && <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${toneMap[tone]} opacity-75`} />}
          <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${toneMap[tone]}`} />
        </span>
        <h4 className="font-semibold text-stone-900 text-sm">{label}</h4>
      </div>
      <button className="text-xs text-orange-500 font-medium flex items-center gap-0.5">
        {count} <ChevronRight className="w-3 h-3" />
      </button>
    </div>
  );
}

function TicketCard({
  order, highlighted, updated, onAdvance, onSetStatus,
}: {
  order: Order;
  highlighted?: boolean;
  updated: boolean;
  onAdvance: (o: Order) => void;
  onSetStatus: (o: Order, s: OrderStatus) => void;
}) {
  const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
  const mins = minutesSince(order.createdAt);
  const stale = mins >= 8;
  return (
    <div className={`bg-white rounded-2xl p-4 shadow-sm border animate-in slide-in-from-top duration-300 transition-all ${
      highlighted ? "border-red-200 ring-1 ring-red-100" : "border-stone-100"
    } ${updated ? "ring-2 ring-emerald-300" : ""}`}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <Badge className="bg-red-500 text-white text-[10px] px-2 py-0.5 mb-1.5 animate-pulse">
            NOUVEAU
          </Badge>
          <h5 className="text-2xl font-bold text-stone-900">{order.tableId}</h5>
          {order.note && (
            <p className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1 mt-1.5 inline-block">
              📝 {order.note}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-stone-600 tabular-nums">{formatOrderTime(order.createdAt)}</p>
          <p className={`text-xs ${stale ? "text-red-500 font-semibold" : "text-stone-400"}`}>
            {relativeSince(order.createdAt)}
          </p>
          <p className="text-xs text-stone-400 mt-0.5">{itemCount} article{itemCount > 1 ? "s" : ""}</p>
        </div>
      </div>

      <div className="space-y-1 mb-4 bg-stone-50 rounded-xl p-3">
        {order.items.map((item, idx) => (
          <p key={idx} className="text-sm text-stone-700 flex items-baseline gap-2">
            <span className="font-bold text-orange-600 tabular-nums w-6">{item.qty}×</span>
            <span className="flex-1">{item.name}</span>
          </p>
        ))}
      </div>

      <div className="flex gap-2">
        <Button
          onClick={() => onSetStatus(order, "prep")}
          variant="outline"
          className="flex-1 border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-sm font-medium"
        >
          <Flame className="w-4 h-4 mr-1.5 text-orange-500" /> Préparer
        </Button>
        <Button
          onClick={() => onAdvance(order)}
          className="flex-1 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-medium"
        >
          <CheckCircle2 className="w-4 h-4 mr-1.5" /> Prêt
        </Button>
      </div>
    </div>
  );
}

function QueueRow({
  order, ready, updated, onAdvance,
}: {
  order: Order;
  ready?: boolean;
  updated: boolean;
  onAdvance: (o: Order) => void;
}) {
  const mins = minutesSince(order.createdAt);
  const stale = !ready && mins >= 10;
  return (
    <div className={`bg-white rounded-xl p-3 shadow-sm border flex items-center gap-3 transition-all ${
      ready ? "border-emerald-200 bg-emerald-50/40" : "border-stone-100"
    } ${updated ? "ring-2 ring-emerald-300" : ""}`}>
      <div className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center flex-shrink-0 ${
        ready ? "bg-emerald-100" : "bg-orange-100"
      }`}>
        {ready ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Flame className="w-4 h-4 text-orange-500" />}
        <span className={`text-[9px] font-bold ${ready ? "text-emerald-700" : "text-orange-600"}`}>
          {order.tableId.replace("Table ", "T")}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-stone-900 truncate">
          {order.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
        </p>
        <p className={`text-xs ${stale ? "text-red-500 font-semibold" : "text-stone-400"}`}>
          {formatOrderTime(order.createdAt)} · {relativeSince(order.createdAt)}
        </p>
      </div>
      <Button
        size="sm"
        onClick={() => onAdvance(order)}
        className={`${ready ? "bg-emerald-500 hover:bg-emerald-600" : "bg-orange-500 hover:bg-orange-600"} text-white rounded-full px-4 h-8 text-xs font-medium flex-shrink-0`}
      >
        {ready ? <><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Terminer</> : <><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Prêt</>}
      </Button>
    </div>
  );
}

// — History tab (fix #10) —
function HistoryTab({ orders, loading, error }: { orders: Order[]; loading: boolean; error: string | null }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <div className="w-8 h-8 border-2 border-orange-400 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm">Chargement de l&apos;historique…</p>
      </div>
    );
  }
  if (error) {
    return <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3">{error}</div>;
  }
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <History className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-sm font-medium">Aucune commande terminée</p>
        <p className="text-xs mt-1">Les commandes marquées « Terminé » apparaîtront ici.</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-stone-400 mb-1">{orders.length} commande{orders.length > 1 ? "s" : ""} terminée{orders.length > 1 ? "s" : ""}</p>
      {orders.map((order) => {
        const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
        return (
          <div key={order.id} className="bg-white rounded-xl p-3 shadow-sm border border-stone-100 flex items-center gap-3">
            <div className="w-9 h-9 bg-stone-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <UtensilsCrossed className="w-4 h-4 text-stone-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-stone-900">{order.tableId}</p>
              <p className="text-xs text-stone-400 truncate">
                {itemCount} article{itemCount > 1 ? "s" : ""} · {order.items.map((i) => i.name).join(", ")}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-sm font-semibold text-stone-700">{formatDZD(order.total)}</p>
              <p className="text-[11px] text-stone-400">
                {new Date(order.updatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// — Settings tab (fix #12: QR generation; sound toggle; logout) —
function SettingsTab({
  soundEnabled, setSoundEnabled, onLogout,
}: {
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  onLogout: () => void;
}) {
  const [tableInput, setTableInput] = useState("1");
  const [copied, setCopied] = useState(false);

  const tableNum = tableInput.replace(/\D/g, "") || "1";
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}/?table=${tableNum}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="space-y-4">
      {/* Sound */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-stone-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
              <Bell className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <h4 className="font-semibold text-stone-900 text-sm">Alerte sonore</h4>
              <p className="text-xs text-stone-500">Son de nouvelle commande</p>
            </div>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            role="switch"
            aria-checked={soundEnabled}
            className={`relative w-12 h-7 rounded-full transition-colors ${soundEnabled ? "bg-emerald-500" : "bg-stone-300"}`}
          >
            <span className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow transition-transform ${soundEnabled ? "translate-x-5" : ""}`} />
          </button>
        </div>
      </section>

      {/* QR generator (fix #12) */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-stone-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
            <QrCode className="w-5 h-5 text-orange-500" />
          </div>
          <div>
            <h4 className="font-semibold text-stone-900 text-sm">QR Code de table</h4>
            <p className="text-xs text-stone-500">Imprimez-le et posez-le sur la table</p>
          </div>
        </div>

        <div className="flex gap-2 mb-3">
          <div className="flex items-center bg-stone-100 rounded-xl px-3">
            <span className="text-sm text-stone-400">Table</span>
          </div>
          <Input
            inputMode="numeric"
            value={tableInput}
            onChange={(e) => setTableInput(e.target.value.replace(/\D/g, "").slice(0, 3))}
            className="w-24 text-center font-bold tabular-nums border-stone-200 focus-visible:ring-orange-400"
          />
        </div>

        <div className="flex flex-col items-center">
          <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-sm">
            <QRCodeSVG 
              value={url} 
              size={160} 
              level="M" 
              includeMargin={false}
              fgColor="#ea580c" // Couleur orange du thème
            />
          </div>
          <p className="text-xs text-stone-400 mt-2 text-center break-all max-w-[220px]">
            {url}
          </p>
          <Button
            onClick={copy}
            variant="outline"
            className="mt-2 border-stone-300 text-stone-700 rounded-full text-xs h-8"
          >
            {copied ? <><Check className="w-3.5 h-3.5 mr-1 text-emerald-500" /> Copié</> : <><Copy className="w-3.5 h-3.5 mr-1" /> Copier le lien</>}
          </Button>
        </div>
      </section>

      {/* Account */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-stone-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-stone-100 rounded-xl flex items-center justify-center">
            <ChefHat className="w-5 h-5 text-stone-500" />
          </div>
          <div>
            <h4 className="font-semibold text-stone-900 text-sm">Session staff</h4>
            <p className="text-xs text-stone-500">Connecté au tableau de bord</p>
          </div>
        </div>
        <Button
          onClick={onLogout}
          variant="outline"
          className="w-full border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-sm"
        >
          <LogOut className="w-4 h-4 mr-2" /> Verrouiller la cuisine
        </Button>
      </section>

      <p className="text-center text-[11px] text-stone-400 pt-2">
        Mon Restaurant © 2026 · KDS v2.0
      </p>
    </div>
  );
}
