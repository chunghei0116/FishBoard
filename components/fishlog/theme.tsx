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
      storageKey="fishlog-theme"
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
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      className="fl-theme-toggle"
      role="switch"
      aria-checked={dark}
      aria-label="深色模式"
      title={dark ? "切換淺色模式" : "切換深色模式"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? (
        <Sun size={17} strokeWidth={1.9} aria-hidden="true" />
      ) : (
        <Moon size={17} strokeWidth={1.9} aria-hidden="true" />
      )}
    </button>
  );
}
