"use client";

// Staff auth for the kitchen dashboard.
// Posts the PIN to /api/staff/verify and stores the returned HMAC token in
// sessionStorage. Mutating requests replay it as `Authorization: Bearer`.

import { useCallback, useState } from "react";

const TOKEN_KEY = "restaurant-staff-token";

export function getStoredStaffToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function useStaffAuth() {
  const [token, setToken] = useState<string | null>(getStoredStaffToken);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async (pin: string) => {
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "PIN incorrect." }));
        setError(data.error || "PIN incorrect.");
        return false;
      }
      const data = (await res.json()) as { token: string };
      setToken(data.token);
      if (typeof window !== "undefined") {
        sessionStorage.setItem(TOKEN_KEY, data.token);
      }
      return true;
    } catch {
      setError("Connexion impossible. Réessayez.");
      return false;
    } finally {
      setVerifying(false);
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    if (typeof window !== "undefined") sessionStorage.removeItem(TOKEN_KEY);
  }, []);

  return { token, isAuthed: Boolean(token), verifying, error, verify, logout };
}

/** Helper for kitchen fetch calls — attaches the Bearer token if present. */
export function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getStoredStaffToken();
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
