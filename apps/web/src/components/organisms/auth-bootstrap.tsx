"use client";
import { useEffect, useRef } from "react";
import { api, getApiError } from "@/lib/api";
import type { UserProfile } from "@/types/api";
import { useAuth } from "@/hooks/use-auth";
import { useAuthStore } from "@/stores/auth";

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
  const authChecked = useAuthStore((state) => state.authChecked);
  // The user restored from localStorage is checked once per page load, in the background.
  const restoredChecked = useRef(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (user) {
      // Keep the stored user for an instant UI, then confirm it with the server.
      if (!authChecked) setAuthChecked();
      if (restoredChecked.current) return;
      restoredChecked.current = true;
      const storedId = user.id;
      const stillStored = () => useAuthStore.getState().user?.id === storedId;
      inFlight.current = true;
      fetchSessionUser()
        .then((fresh) => {
          // A sign-out or another sign-in while this was in flight wins.
          if (fresh && stillStored()) setUser(fresh);
        })
        .catch((error) => {
          // On 401 the API client already tried a refresh; if that failed too, the stored user is stale.
          // Network errors keep the stored user, since the session may well be fine.
          if (getApiError(error).status === 401 && stillStored()) {
            useAuthStore.setState({ user: null, sessionConfirmed: false });
          }
        })
        .finally(() => {
          inFlight.current = false;
          // A failed refresh signs out, which clears `authChecked`; settle it so pages stop waiting.
          if (!useAuthStore.getState().authChecked) setAuthChecked();
        });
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
  }, [user, authChecked, setUser, setAuthChecked]);
  return null;
}
