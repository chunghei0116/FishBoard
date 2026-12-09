"use client";
import { useLoading } from "./loading-dialog";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { Download, LogOut, Palette, Upload } from "lucide-react";
import { useFishLog } from "./provider";
import { speciesName } from "@/lib/fish-log";
import { THEME_OPTIONS } from "./theme";
import Gear from "./gear";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function csvCell(value: string | number | undefined) {
  const s = value === undefined ? "" : String(value);
  return `"${s.replaceAll('"', '""')}"`;
}

export default function Settings() {
  const { user, config, login, logout, data } = useFishLog();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const logoutDialog = useRef<HTMLDialogElement>(null);
  useLoading(busy, user ? "登出中…" : "登入中…", 2);

  useEffect(() => {
    const el = logoutDialog.current;
    if (confirmLogout) el?.showModal();
    else el?.close();
  }, [confirmLogout]);

  const speciesCount = new Set(data.catches.map((c) => c.speciesId)).size;
  const bestLength = data.catches.reduce((m, c) => Math.max(m, c.length ?? 0), 0);
  const currentYear = new Date().getFullYear();
  const activeTheme = mounted ? theme || "light" : "light";

  async function account() {
    setBusy(true);
    setError("");
    try {
      if (user) {
        setConfirmLogout(false);
        await logout();
      } else {
        await login();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function exportJSON() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `fish-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCSV() {
    const header = [
      "Date",
      "Period",
      "Species",
      "Location",
      "Length(cm)",
      "Weight(g)",
      "Rod",
      "Reel",
      "MainLine",
      "Leader",
      "Lure",
      "Note",
    ];
    const rows = data.catches.map((c) => {
      const fish = data.species.find((s) => s.id === c.speciesId);
      return [
        c.date,
        c.period,
        fish ? speciesName(fish) : c.speciesId,
        c.location,
        c.length,
        c.weight,
        c.rod,
        c.reel,
        c.line,
        c.leaderLine,
        c.lure,
        c.note,
      ]
        .map(csvCell)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `fish-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fl-settings">
      {/* Prototype 06 Header */}
      <header className="fl-profile-header">
        <h1>我的記錄與裝備</h1>
        <div className="fl-profile-avatar">
          <Image
            src="/images/angler-avatar.png"
            alt={user?.displayName || "釣手頭像"}
            width={76}
            height={76}
            priority
          />
        </div>
      </header>

      {/* Annual Summary 3-Column Card */}
      <section className="fl-annual-card" aria-label="年度總結">
        <p className="fl-annual-eyebrow">
          年度總結 · {currentYear}年記錄
        </p>
        <div className="fl-annual-grid">
          <div>
            <strong>{data.catches.length}</strong>
            <span>總漁獲</span>
          </div>
          <div>
            <strong>{speciesCount}</strong>
            <span>魚種</span>
          </div>
          <div>
            <strong>{bestLength ? `${bestLength} cm` : "—"}</strong>
            <span>個人紀錄</span>
          </div>
        </div>
      </section>

      {/* 常用釣具 (Clean 4-Row Inline Editable List) */}
      <section id="loadout" aria-label="常用釣具">
        <Gear embedded />
      </section>

      {/* 數據與設定 */}
      <section className="fl-group-section" aria-labelledby="preferences-title">
        <h2 id="preferences-title">數據與設定</h2>
        <div className="fl-list-card">
          <button type="button" className="fl-list-row" onClick={exportCSV}>
            <span className="fl-list-row-label">
              <Upload size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>匯出 CSV 數據</span>
            </span>
            <span className="fl-row-value">.csv</span>
          </button>

          <button type="button" className="fl-list-row" onClick={exportJSON}>
            <span className="fl-list-row-label">
              <Download size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>匯出 JSON 備份</span>
            </span>
            <span className="fl-row-value">.json</span>
          </button>

          <div className="fl-list-row">
            <span className="fl-list-row-label">
              <Palette size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>外觀主題</span>
            </span>
            <div className="fl-theme-pills" role="group" aria-label="外觀主題">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={activeTheme === opt.id}
                  onClick={() => setTheme(opt.id)}
                >
                  {opt.label.slice(0, 2)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="fl-list-row"
            onClick={() => {
              if (user) setConfirmLogout(true);
              else void account();
            }}
            disabled={busy || !config?.firebase}
          >
            <span className="fl-list-row-label fl-row-danger">
              <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>{busy ? "處理中…" : user ? "登出帳戶" : "Google 登入"}</span>
            </span>
            <span className="fl-row-value">{user?.email || "私人日誌"}</span>
          </button>
        </div>

        {error && (
          <p className="fl-error-banner mt-3" role="alert">
            {error}
          </p>
        )}
      </section>

      <dialog
        ref={logoutDialog}
        className="fl-confirm-dialog"
        aria-labelledby="logout-confirm-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else setConfirmLogout(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !busy) {
            setConfirmLogout(false);
          }
        }}
        onClose={() => setConfirmLogout(false)}
      >
        <span className="fl-confirm-icon" aria-hidden="true">
          <LogOut size={20} strokeWidth={1.9} />
        </span>
        <h2 id="logout-confirm-title">確認登出帳戶？</h2>
        <p>
          登出後將返回登入畫面。你的漁獲記錄與魚種圖鑑已安全儲存在雲端，隨時可重新登入。
        </p>
        <div className="fl-confirm-actions">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={() => setConfirmLogout(false)}
          >
            取消
          </button>
          <button
            type="button"
            className="fl-danger"
            disabled={busy}
            onClick={() => void account()}
          >
            {busy ? "登出中…" : "確認登出"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
