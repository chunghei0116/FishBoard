"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Fish, Plus, User } from "lucide-react";
import { updateAddVisibility } from "@/lib/mobile-navigation";
import { useFishLog } from "./provider";
import { useContentPath } from "./content-navigation";
import { ThemeSwitch } from "./theme";
import { FishboardLogo } from "./brand-logo";
import Landing from "./landing";

const AddCatch = dynamic(() => import("./add-catch"), { ssr: false });

export const FISHLOG_NAV_ITEMS = [
  { href: "/", label: "漁獲", Icon: Fish },
  { href: "/collection", label: "圖鑑", Icon: BookOpen },
  { href: "/settings", label: "我的", Icon: User },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const route = usePathname();
  const contentPath = useContentPath();
  const path = contentPath ?? route;
  const { error, user } = useFishLog();
  const reduced = useReducedMotion();
  const [adding, setAdding] = useState(false);
  const [scrollVisibility, setScrollVisibility] = useState({ path, hidden: false });
  const addHidden = scrollVisibility.path === path && scrollVisibility.hidden;

  const activeHref = path.startsWith("/species")
    ? "/collection"
    : path === "/settings" || path === "/gear"
      ? "/settings"
      : "/";

  const showFloatingAdd =
    !contentPath &&
    (path === "/" || path === "/journal");

  useEffect(() => {
    const scroller = contentPath
      ? document.querySelector<HTMLElement>(".island-popup-body")
      : null;
    const target = scroller ?? window;
    const scrollY = () => (scroller ? scroller.scrollTop : window.scrollY);
    let state = { lastY: scrollY(), travel: 0, hidden: false };
    let frame = 0;
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        state = updateAddVisibility(
          state,
          scrollY(),
          scroller
            ? scroller.scrollHeight - scroller.clientHeight
            : document.documentElement.scrollHeight - window.innerHeight,
        );
        setScrollVisibility((previous) =>
          previous.path === path && previous.hidden === state.hidden
            ? previous
            : { path, hidden: state.hidden },
        );
      });
    }
    target.addEventListener("scroll", scroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, [path, contentPath]);

  if (!user) {
    return (
      <div className="fl-shell fl-shell-guest">
        <header className="fl-guest-header">
          <Link href="/" className="fl-guest-brand" aria-label="Fishboard 釣魚日誌">
            <FishboardLogo size={24} />
            <span>Fishboard</span>
          </Link>
          <ThemeSwitch />
        </header>
        <Landing />
      </div>
    );
  }

  return (
    <>
      <div className="fl-shell fl-app-shell">
        <a href="#main-content" className="fl-skip-link">
          跳至主要內容
        </a>

        {/* Subtle Desktop Top Nav (hidden on mobile where 3-tab bottom bar leads) */}
        <header className="fl-desktop-topbar">
          <div className="fl-desktop-topbar-inner">
            <Link href="/" className="fl-desktop-brand">
              <FishboardLogo size={24} />
              <span>釣魚日誌</span>
            </Link>
            <nav className="fl-desktop-tabs" aria-label="主要導覽">
              {FISHLOG_NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = activeHref === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`fl-desktop-tab${active ? " is-active" : ""}`}
                  >
                    <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="fl-desktop-actions">
              <ThemeSwitch />
              <button
                type="button"
                className="fl-desktop-add-btn"
                onClick={() => setAdding(true)}
              >
                <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>記錄漁獲</span>
              </button>
            </div>
          </div>
        </header>

        <main id="main-content" className="fl-main-content">
          {error && (
            <p className="fl-error-banner" role="alert">
              <span>{error}</span>
              <Link href="/settings">帳戶設定</Link>
            </p>
          )}
          {children}
        </main>
      </div>

      {/* Floating Primary Action Pill (+ 記錄漁獲) — Matches Prototype 01 */}
      {showFloatingAdd && (
        <div className="fl-fab-wrap">
          <motion.button
            type="button"
            className="fl-fab-add"
            aria-label="記錄漁獲"
            aria-hidden={addHidden && !adding}
            tabIndex={addHidden && !adding ? -1 : 0}
            initial={false}
            animate={{
              y: addHidden && !adding ? 80 : 0,
              opacity: addHidden && !adding ? 0 : 1,
            }}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.32, 0.72, 0, 1] }
            }
            onFocus={() => setScrollVisibility({ path, hidden: false })}
            onClick={() => setAdding(true)}
          >
            <span className="fl-fab-disc" aria-hidden="true">
              <Plus size={16} strokeWidth={2.3} />
            </span>
            <span>記錄漁獲</span>
          </motion.button>
        </div>
      )}

      {/* Fixed 3-Tab Minimal Bottom Navigation Bar (漁獲 / 圖鑑 / 我的) */}
      <nav className="fl-mobile-nav" aria-label="主要導覽">
        {FISHLOG_NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = activeHref === href;
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`fl-tab-item${active ? " is-active" : ""}`}
            >
              <Icon size={21} strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {adding && <AddCatch onClose={() => setAdding(false)} />}
    </>
  );
}
