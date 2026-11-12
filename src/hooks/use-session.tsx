"use client";

import { createContext, useContext, type ReactNode } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { SessionUser } from "@/types/api";

type SessionContextValue = {
  user: SessionUser;
  refresh: () => Promise<unknown>;
  isManager: boolean;
  isAdmin: boolean;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ initialUser, children }: { initialUser: SessionUser; children: ReactNode }) {
  const { data, mutate } = useSWR<SessionUser>("/api/auth/me", fetcher, { fallbackData: initialUser });
  const user = data ?? initialUser;
  return (
    <SessionContext.Provider
      value={{
        user,
        refresh: () => mutate(),
        isManager: user.role !== "agent",
        isAdmin: user.role === "admin",
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
