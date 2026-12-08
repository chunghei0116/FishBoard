"use client";
import { useLoading } from "./loading-dialog";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { Download, FileSpreadsheet, LogOut, Moon, Sun, Waves } from "lucide-react";
import { useFishLog } from "./provider";
import { speciesName } from "@/lib/fish-log";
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
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useLoading(busy, user ? "登出中…" : "登入中…", 2);
  const speciesCount = new Set(data.catches.map((c) => c.speciesId)).size;
  const bestLength = data.catches.reduce((m, c) => Math.max(m, c.length ?? 0), 0);

  async function account() {
    setBusy(true);
    setError("");
    try {
      if (user) await logout();
      else await login();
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
    <div className="fl-settings fl-angler-profile">
      {/* Flighty Passport-Inspired Angler License */}
      <section className="fl-fishing-license fl-passport-card" aria-labelledby="license-title">
        <header className="fl-license-header">
          <h1 id="license-title">釣魚證 // ANGLER PASSPORT</h1>
          <span>
            <Waves size={15} aria-hidden="true" />
            HK WATERS
          </span>
        </header>
        <div className="fl-license-body">
          <div className="fl-license-portrait">
            <Image
              src="/images/angler-avatar.png"
              alt="戴著藍色帽子的可愛卡通男性釣手"
              width={360}
              height={360}
              priority
            />
          </div>
          <div className="fl-license-holder">
            <span className="fl-license-label">LICENSED ANGLER</span>
            <h2>{user?.displayName || "釣魚日誌會員"}</h2>
            <div className="fl-license-stats fl-passport-stats">
              <div>
                <strong>{speciesCount}</strong>
                <span>已解鎖魚種</span>
              </div>
              <div>
                <strong>{data.catches.length}</strong>
                <span>總漁獲數</span>
              </div>
              <div>
                <strong>{bestLength ? `${bestLength}` : "—"}</strong>
                <span>最長 PB (cm)</span>
              </div>
            </div>
          </div>
        </div>
        <footer className="fl-license-footer">
          <span>22°18&apos;N · 114°11&apos;E · HONG KONG</span>
          <span>PRIVATE TELEMETRY LOG</span>
        </footer>
      </section>

      <section
        id="loadout"
        className="fl-profile-loadout"
        aria-label="裝備配置"
      >
        <Gear embedded />
      </section>

      <section
        className="fl-profile-preferences"
        aria-labelledby="preferences-title"
      >
        <h2 id="preferences-title">設定與資料</h2>
        <div className="fl-preference-row fl-preference-theme">
          <div>
            <span>外觀主題</span>
            <small>預設深海微光深色模式，可隨時切換日間毛玻璃</small>
          </div>
          <div className="fl-theme-options" role="group" aria-label="外觀主題">
            <button
              type="button"
              aria-pressed={mounted && resolvedTheme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={15} aria-hidden="true" />
              深海微光
            </button>
            <button
              type="button"
              aria-pressed={mounted && resolvedTheme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={15} aria-hidden="true" />
              日間淺色
            </button>
          </div>
        </div>
        <div className="fl-preference-row">
          <div>
            <span>紀錄備份</span>
            <small>匯出完整 JSON 備份或試算表用 CSV 檔案</small>
          </div>
          <div className="fl-export-actions">
            <button
              type="button"
              className="fl-preference-action"
              onClick={exportCSV}
            >
              <FileSpreadsheet size={15} aria-hidden="true" />
              匯出 CSV
            </button>
            <button
              type="button"
              className="fl-preference-action"
              onClick={exportJSON}
            >
              <Download size={15} aria-hidden="true" />
              匯出 JSON
            </button>
          </div>
        </div>
        <div className="fl-preference-row fl-preference-account">
          <div>
            <span>帳戶</span>
            <small>{user?.email || "私人日誌"}</small>
          </div>
          <button
            type="button"
            className="fl-preference-action"
            onClick={() => void account()}
            disabled={busy || !config?.firebase}
          >
            <LogOut size={15} aria-hidden="true" />
            {busy ? "連接中…" : user ? "登出" : "Google 登入"}
          </button>
        </div>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
