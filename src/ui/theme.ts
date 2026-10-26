// Light or dark look for the landing page. Follows the device until the person picks one; the choice is remembered.
import { create } from "zustand";

export type Theme = "light" | "dark";
const KEY = "angadi-theme";

function initial(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* private mode */
  }
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const useTheme = create<{ theme: Theme; toggle: () => void }>((set, get) => ({
  theme: typeof window === "undefined" ? "light" : initial(),
  toggle: () => {
    const theme: Theme = get().theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
    set({ theme });
  },
}));
