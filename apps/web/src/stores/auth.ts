// src/stores/auth.ts
import { create, type StateCreator } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";

export type Role = "USER" | "ADMIN";
export type AuthUser = { id: string; email: string; role: Role };

export type AuthState = {
  user: AuthUser | null;
  hydrated: boolean;
  authChecked: boolean;
  /**
   * True once the server has vouched for `user` in this page load (validate, refresh or sign-in).
   * A user restored from localStorage alone is not confirmed, so admin-only UI waits for this.
   */
  sessionConfirmed: boolean;
  /**
   * Bumped on every sign-in, sign-out and user change, so a request can tell whether the
   * session it started under is still the current one when it returns.
   */
  sessionGeneration: number;
  setUser: (user: AuthUser | null) => void;
  logout: () => void;
  setAuthChecked: () => void;
};

const creator: StateCreator<AuthState> = (set) => {
  return ({
  user: null,
  hydrated: false,
  authChecked: false,
  sessionConfirmed: false,
  sessionGeneration: 0,
    setUser: (user) =>
      set((state) => ({
        user,
        hydrated: true,
        sessionConfirmed: user != null,
        sessionGeneration: state.sessionGeneration + 1,
      })),
    logout: () =>
      set((state) => ({
        user: null,
        authChecked: false,
        hydrated: true,
        sessionConfirmed: false,
        sessionGeneration: state.sessionGeneration + 1,
      })),
    setAuthChecked: () => set({ authChecked: true }),
  });
};

type PersistedAuthState = Pick<AuthState, "user">;

// The server has no localStorage. Prerendering still runs the store, so writes go nowhere there.
const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export const useAuthStore = create<AuthState>()(
  persist<AuthState, [], [], PersistedAuthState>(creator, {
    name: "auth",
    storage: createJSONStorage<PersistedAuthState>(() =>
      typeof window !== "undefined" ? localStorage : serverStorage
    ),
      // allow automatic rehydration so persisted `user` is loaded
      partialize: (state) => ({ user: state.user }),
      onRehydrateStorage: () => () => {
        // localStorage rehydrates synchronously while `create` is still running,
        // before `useAuthStore` is assigned. Defer, or the setState throws and
        // `hydrated` stays false, leaving protected pages blank after a reload.
        queueMicrotask(() => useAuthStore.setState({ hydrated: true }));
      },
  })
);
