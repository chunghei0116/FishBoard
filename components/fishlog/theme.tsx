"use client";
import { useSyncExternalStore } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function JournalTheme({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      enableSystem={false}
      storageKey="fishlog-hgss-theme"
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const silver = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      className="fl-theme-toggle"
      role="switch"
      aria-checked={silver}
      aria-label={silver ? "魂銀主題（點擊切換心金）" : "心金主題（點擊切換魂銀）"}
      title={silver ? "切換心金暖金主題 (HeartGold)" : "切換魂銀夜藍主題 (SoulSilver)"}
      onClick={() => setTheme(silver ? "light" : "dark")}
    >
      {silver ? (
        <Moon size={15} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Sun size={15} strokeWidth={2} aria-hidden="true" />
      )}
      <span>{silver ? "魂銀" : "心金"}</span>
    </button>
  );
}
