"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Backpack,
  Waves,
  BookOpen,
  MapPin,
  Plus,
  Fish,
  ArrowUpRight,
  NotebookPen,
  Menu,
  X,
} from "lucide-react";
import { updateAddVisibility } from "@/lib/mobile-navigation";
import { useFishLog } from "./provider";
import { useContentPath } from "./content-navigation";
import { ThemeSwitch } from "./theme";
import Landing from "./landing";

const AddCatch = dynamic(() => import("./add-catch"), { ssr: false });

export const FISHLOG_NAV_ITEMS = [
  { href: "/", label: "城都水域", Icon: Waves },
  { href: "/journal", label: "漁獲紀錄", Icon: NotebookPen },
  { href: "/collection", label: "魚類圖鑑", Icon: BookOpen },
  { href: "/map", label: "釣點地圖", Icon: MapPin },
  { href: "/settings", label: "道具箱", Icon: Backpack },
];

function Brand() {
  return (
    <Link href="/" className="fl-brand" aria-label="Fishboard 心金釣魚日誌首頁">
      <span className="fl-brand-mark">
        <Fish size={17} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span>
        <b>FISHBOARD</b>
        <small>JOHTO ANGLER</small>
      </span>
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const route = usePathname();
  const contentPath = useContentPath();
  const path = contentPath ?? route;
  const { error, user, data } = useFishLog();
  const reduced = useReducedMotion();
  const [adding, setAdding] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollVisibility, setScrollVisibility] = useState({ path, hidden: false });
  const addHidden = scrollVisibility.path === path && scrollVisibility.hidden;
  const activeHref = path.startsWith("/species")
    ? "/collection"
    : path.startsWith("/catches") || path === "/add"
      ? "/journal"
      : path;
  const speciesCount = new Set(data.catches.map((c) => c.speciesId)).size;
  const trainerLevel = Math.min(
    99,
    Math.max(1, Math.floor((data.catches.length * 100 + speciesCount * 150) / 250) + 1),
  );

  useEffect(() => {
    const scroller = contentPath ? document.querySelector<HTMLElement>(".island-popup-body") : null;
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

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const navLinks = (mode: "desktop" | "drawer" | "mobile") =>
    FISHLOG_NAV_ITEMS.map(({ href, label, Icon }) => {
      const active = activeHref === href;
      return (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          className={
            (mode === "desktop" ? "fl-top-nav-link" : "fl-nav-link") +
            (active ? " is-active" : "")
          }
          onClick={() => {
            if (mode === "drawer") setMenuOpen(false);
          }}
        >
          {mode === "mobile" && active && (
            <motion.span
              className="fl-nav-indicator"
              layoutId="mobile-nav-indicator"
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 34 }
              }
            />
          )}
          {mode !== "desktop" && (
            <Icon size={mode === "mobile" ? 18 : 16} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{label}</span>
          {mode !== "mobile" && href === "/collection" && speciesCount > 0 && (
            <small>{speciesCount}</small>
          )}
        </Link>
      );
    });

  if (!contentPath && path === "/") return <>{children}</>;
  if (!user) {
    return (
      <div className="fl-shell fl-shell-guest">
        <header className="fl-header">
          <Brand />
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
        <header className="fl-topbar">
          <div className="fl-topbar-left">
            <button
              type="button"
              className="fl-burger-btn fl-mobile-only-burger"
              aria-label={menuOpen ? "關閉功能選單" : "開啟功能選單"}
              aria-expanded={menuOpen}
              aria-controls="fl-burger-drawer"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <X size={18} strokeWidth={2.2} /> : <Menu size={18} strokeWidth={2.2} />}
            </button>
            <Brand />
            <nav className="fl-desktop-nav" aria-label="主要導覽">
              {navLinks("desktop")}
            </nav>
          </div>
          <div className="fl-header-actions">
            <ThemeSwitch />
            <button
              type="button"
              className="fl-primary fl-desktop-add"
              onClick={() => setAdding(true)}
            >
              <Plus size={15} strokeWidth={2.4} />
              收竿紀錄
            </button>
          </div>
        </header>

        {menuOpen && (
          <div
            className="fl-drawer-backdrop"
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <aside
          id="fl-burger-drawer"
          className="fl-sidebar fl-drawer"
          data-open={menuOpen ? "true" : "false"}
          aria-label="城都選單"
        >
          <div className="fl-drawer-head">
            <Brand />
            <button
              type="button"
              className="fl-drawer-close"
              aria-label="關閉選單"
              onClick={() => setMenuOpen(false)}
            >
              <X size={17} strokeWidth={2.2} />
            </button>
          </div>
          <p className="fl-sidebar-label">JOHTO MENU</p>
          <nav aria-label="側欄主要導覽">{navLinks("drawer")}</nav>
          <div className="fl-drawer-actions">
            <button
              type="button"
              className="fl-primary"
              onClick={() => {
                setMenuOpen(false);
                setAdding(true);
              }}
            >
              <Plus size={15} strokeWidth={2.4} />
              新增漁獲
            </button>
          </div>
          <div className="fl-sidebar-note">
            <b>
              {user.displayName || "釣手會員"} · Lv.{trainerLevel}
            </b>
            <p>{user.email || "私人釣魚日誌帳戶"}</p>
            <div className="fl-sidebar-meta">
              <span><strong>{data.catches.length}</strong>漁獲</span>
              <span><strong>{speciesCount}</strong>圖鑑</span>
            </div>
          </div>
        </aside>

        <main id="main-content" className="fl-main-content">
          {error && (
            <p className="fl-error" role="alert">
              {error}{" "}
              <Link href="/settings">
                道具箱與登入設定 <ArrowUpRight size={14} />
              </Link>
            </p>
          )}
          {children}
        </main>
      </div>

      <div className="fl-mobile-dock">
        <motion.button
          type="button"
          className="fl-mobile-add"
          aria-label="新增漁獲"
          aria-hidden={addHidden && !adding}
          tabIndex={addHidden && !adding ? -1 : 0}
          initial={false}
          animate={{
            x: addHidden && !adding ? -90 : 0,
            opacity: addHidden && !adding ? 0 : 1,
            rotate: addHidden && !adding ? -25 : 0,
          }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 28 }}
          onFocus={() => setScrollVisibility({ path, hidden: false })}
          onClick={() => setAdding(true)}
        >
          <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
        </motion.button>
        <nav className="fl-mobile-nav" aria-label="手機主要導覽">
          {navLinks("mobile")}
        </nav>
      </div>
      {adding && <AddCatch onClose={() => setAdding(false)} />}
    </>
  );
}
