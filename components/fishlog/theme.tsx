"use client";
import { useSyncExternalStore } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Palette, Sun } from "lucide-react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export const THEME_OPTIONS = [
  { id: "light", label: "純白極簡" },
  { id: "warm", label: "暖紙手帳" },
  { id: "dark", label: "低調霧黑" },
] as const;

export function JournalTheme({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      themes={["light", "warm", "dark"]}
      enableSystem={false}
      storageKey="fishlog-minimal-theme"
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const current = mounted ? theme || "light" : "light";
  const next = current === "light" ? "warm" : current === "warm" ? "dark" : "light";
  const label =
    current === "dark" ? "低調霧黑" : current === "warm" ? "暖紙手帳" : "純白極簡";

  return (
    <button
      type="button"
      className="fl-theme-toggle"
      aria-label={`目前主題：${label}，點擊切換`}
      title={`外觀主題：${label}`}
      onClick={() => setTheme(next)}
    >
      {current === "dark" ? (
        <Moon size={16} strokeWidth={1.8} aria-hidden="true" />
      ) : current === "warm" ? (
        <Palette size={16} strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <Sun size={16} strokeWidth={1.8} aria-hidden="true" />
      )}
    </button>
  );
}
