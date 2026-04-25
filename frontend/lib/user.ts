import { api } from "./api";

const KEY = "bunq_app_user_id";

export function getStoredUserId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(KEY);
}

export async function getOrCreateUserId(): Promise<string> {
  const stored = getStoredUserId();
  if (stored) return stored;

  try {
    const data = await api.bunq.accounts();
    const acc = data.accounts[0];
    if (acc) {
      const id = `bunq_${acc.user_id}`;
      localStorage.setItem(KEY, id);
      return id;
    }
  } catch {}

  const fallback = `user_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(KEY, fallback);
  return fallback;
}
