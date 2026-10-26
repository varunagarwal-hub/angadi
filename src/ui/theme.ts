// Light or dark look for the whole app (landing, workspace, tracker). Follows the device until the person picks one; the choice is remembered.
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

function apply(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("theme-dark", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0A0F1A" : "#F3F6F4");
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
    apply(theme);
  },
}));

apply(useTheme.getState().theme);
