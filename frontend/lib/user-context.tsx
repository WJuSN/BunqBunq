"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type SandboxUser = {
  id: string;
  name: string;
  emoji: string;
  accent: string;
  phone: string;
  bunqUserId: number;
};

export const SANDBOX_USERS: SandboxUser[] = [
  { id: "demo_arhan", name: "Arhan", emoji: "🎉", accent: "#2CC263", phone: "+31613234688", bunqUserId: 2915 },
  { id: "demo_lena",  name: "Lena",  emoji: "🌙", accent: "#4A8FF5", phone: "+31616269385", bunqUserId: 2917 },
  { id: "demo_max",   name: "Max",   emoji: "🎸", accent: "#E07800", phone: "+31616391433", bunqUserId: 2918 },
  { id: "demo_sara",  name: "Sara",  emoji: "💃", accent: "#C264FF", phone: "+31616437686", bunqUserId: 2920 },
];

const STORAGE_KEY = "mates_selected_user";

type UserCtx = {
  user: SandboxUser | null;
  setUser: (u: SandboxUser) => void;
  logout: () => void;
};

export const UserContext = createContext<UserCtx>({
  user: null,
  setUser: () => {},
  logout: () => {},
});

export function useUser() {
  return useContext(UserContext);
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SandboxUser | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const found = SANDBOX_USERS.find((u) => u.id === stored);
        if (found) setUserState(found);
      }
    } catch {}
  }, []);

  const setUser = useCallback((u: SandboxUser) => {
    setUserState(u);
    try { localStorage.setItem(STORAGE_KEY, u.id); } catch {}
  }, []);

  const logout = useCallback(() => {
    setUserState(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }, []);

  return (
    <UserContext.Provider value={{ user, setUser, logout }}>
      {children}
    </UserContext.Provider>
  );
}
