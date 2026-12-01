"use client";
import { useCallback, useEffect, useRef } from "react";
import { api, getApiError } from "@/lib/api";
import type { UserProfile } from "@/types/api";
import { useAuth } from "@/hooks/use-auth";
import { useAuthStore } from "@/stores/auth";

/** Waits before each retry when confirming a stored session fails without a 401. */
const CONFIRM_RETRY_DELAYS_MS = [1_000, 3_000, 9_000];

/** Asks the API who is signed in. Null means no user came back; a thrown error carries the status. */
async function fetchSessionUser(): Promise<UserProfile | null> {
  const res = await api.get<{ valid: boolean; user?: UserProfile }>("/auth/validate");
  if (res.data?.user) return res.data.user;
  try {
    const me = await api.get<UserProfile>("/users/me");
    return me.data ?? null;
  } catch {
    return null;
  }
}

export function AuthBootstrap() {
  const { user, setUser, setAuthChecked } = useAuth();
  const hydrated = useAuthStore((state) => state.hydrated);
  const authChecked = useAuthStore((state) => state.authChecked);
  const sessionConfirmed = useAuthStore((state) => state.sessionConfirmed);
  // The user restored from localStorage is checked once per page load, in the background.
  const restoredChecked = useRef(false);
  const inFlight = useRef(false);
  const retries = useRef(0);
  const retryTimer = useRef<number | null>(null);

  const clearRetry = useCallback(() => {
    if (retryTimer.current != null) window.clearTimeout(retryTimer.current);
    retryTimer.current = null;
  }, []);

  // Confirms the stored user with the server. Admin pages stay hidden until this succeeds.
  const confirmStored = useCallback(
    function confirm() {
      const start = useAuthStore.getState();
      if (inFlight.current || !start.user || start.sessionConfirmed) return;
      // A sign-out, sign-in or refresh while this is in flight bumps the generation and wins.
      const generation = start.sessionGeneration;
      const stillCurrent = () => useAuthStore.getState().sessionGeneration === generation;
      inFlight.current = true;
      fetchSessionUser()
        .then((fresh) => {
          if (fresh && stillCurrent()) setUser(fresh);
        })
        .catch((error) => {
          if (!stillCurrent()) return;
          // On 401 the API client already tried a refresh; if that failed too, the stored user is stale.
          if (getApiError(error).status === 401) {
            useAuthStore.setState((state) => ({
              user: null,
              sessionConfirmed: false,
              sessionGeneration: state.sessionGeneration + 1,
            }));
            return;
          }
          // Network and server errors keep the stored user, since the session may well be fine.
          const delay = CONFIRM_RETRY_DELAYS_MS[retries.current];
          if (delay == null) return;
          retries.current += 1;
          clearRetry();
          retryTimer.current = window.setTimeout(confirm, delay);
        })
        .finally(() => {
          inFlight.current = false;
          // A failed refresh signs out, which clears `authChecked`; settle it so pages stop waiting.
          if (!useAuthStore.getState().authChecked) setAuthChecked();
        });
    },
    [setUser, setAuthChecked, clearRetry]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (user) {
      // Keep the stored user for an instant UI, then confirm it with the server.
      if (!authChecked) setAuthChecked();
      if (restoredChecked.current) return;
      restoredChecked.current = true;
      confirmStored();
      return;
    }
    restoredChecked.current = true;
    if (authChecked || inFlight.current) return;
    inFlight.current = true;
    (async () => {
      try {
        const fresh = await fetchSessionUser();
        // A sign-in that finished first keeps its user.
        if (fresh && !useAuthStore.getState().user) setUser(fresh);
      } catch {
        // not authenticated; ignore
      } finally {
        inFlight.current = false;
        setAuthChecked();
      }
    })();
  }, [hydrated, user, authChecked, setUser, setAuthChecked, confirmStored]);

  // An unconfirmed stored user is checked again as soon as the browser is back online.
  useEffect(() => {
    if (!user || sessionConfirmed) {
      clearRetry();
      return;
    }
    const onOnline = () => {
      clearRetry();
      retries.current = 0;
      confirmStored();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [user, sessionConfirmed, confirmStored, clearRetry]);

  useEffect(() => clearRetry, [clearRetry]);

  return null;
}
