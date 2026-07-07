"use client";

// Swedish House — single-page orchestrator.
//
// Per project constraints the user only sees the `/` route, so the landing /
// client / kitchen screens are switched in client state. The kitchen screen is
// internally gated by a staff PIN (fix #13).

import { useCallback, useState, useEffect } from "react";
import Landing from "@/components/swedish/landing";
import ClientMenu from "@/components/swedish/client-menu";
import KitchenDashboard from "@/components/swedish/kitchen-dashboard";

type View = "landing" | "client" | "kitchen";

export default function Page() {
  const [view, setView] = useState<View>("landing");
  const [tableId, setTableId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("table");
      if (t && /^\d+$/.test(t)) {
        setTableId(`Table ${t}`);
        setView("client");
      }
    }
  }, []);

  // Read the ?table= URL param when entering client mode (fix #6 — a table is
  // now required rather than silently defaulting to "Table 12"). The ClientMenu
  // shows a picker if no param is present.
  const goClient = useCallback(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("table");
      if (t && /^\d+$/.test(t)) setTableId(`Table ${t}`);
    }
    setView("client");
  }, []);
  const goKitchen = useCallback(() => setView("kitchen"), []);
  const goHome = useCallback(() => setView("landing"), []);

  if (view === "client") {
    return <ClientMenu initialTableId={tableId} onExit={goHome} />;
  }
  if (view === "kitchen") {
    return <KitchenDashboard onExit={goHome} />;
  }
  return <Landing onPickClient={goClient} onPickKitchen={goKitchen} />;
}
