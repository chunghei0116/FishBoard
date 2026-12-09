"use client";
import { useLoading } from "./loading-dialog";
import { useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { Download, FileSpreadsheet, LogOut, Moon, Sun, Waves } from "lucide-react";
import { useFishLog } from "./provider";
import { speciesName } from "@/lib/fish-log";
import { HpProgressBar, TypeBadge, computeTrainerStats } from "./hgss-ui";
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
  useLoading(busy, user ? "正在安全登出…" : "正在登入釣手帳戶…", 2);

  const trainer = useMemo(
    () => computeTrainerStats(data.catches, data.species),
    [data.catches, data.species],
  );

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
      {/* HGSS Trainer Card (釣手名片證) */}
      <section className="fl-fishing-license fl-passport-card" aria-labelledby="license-title">
        <header className="fl-license-header">
          <h1 id="license-title">釣手名片 // TRAINER CARD</h1>
          <span className="inline-flex items-center gap-2">
            <TypeBadge tone="silver">Lv.{trainer.level}</TypeBadge>
            <Waves size={15} aria-hidden="true" />
            JOHTO · HK
          </span>
        </header>
        <div className="fl-license-body">
          <div className="fl-license-portrait">
            <Image
              src="/images/angler-avatar.png"
              alt="戴著藍色帽子的釣手頭像"
              width={360}
              height={360}
              priority
            />
          </div>
          <div className="fl-license-holder">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="fl-license-label">{trainer.rankTitle}</span>
              <TypeBadge tone="gold">
                {mounted && resolvedTheme === "dark" ? "SOULSILVER" : "HEARTGOLD"}
              </TypeBadge>
            </div>
            <h2>{user?.displayName || "釣魚日誌會員"}</h2>
            <div className="fl-license-stats fl-passport-stats">
              <div>
                <strong>{trainer.speciesCount}</strong>
                <span>已解鎖圖鑑</span>
              </div>
              <div>
                <strong>{trainer.totalCatches}</strong>
                <span>總釣獲數</span>
              </div>
              <div>
                <strong>{trainer.bestLength ? `${trainer.bestLength}` : "—"}</strong>
                <span>最大 PB (cm)</span>
              </div>
            </div>
            <div className="mt-3">
              <HpProgressBar
                value={Math.max(10, trainer.expPct)}
                tag="EXP"
                tone="gold"
                label={`常去釣點：${trainer.topSpot}`}
                valueText={`${trainer.expInLevel}/${trainer.expNext}`}
              />
            </div>
          </div>
        </div>
        <footer className="fl-license-footer">
          <span>22°18&apos;N · 114°11&apos;E · HONG KONG WATERS</span>
          <span>POKÉGEAR SAVE DATA</span>
        </footer>
      </section>

      {/* Tackle Box / Bag */}
      <section
        id="loadout"
        className="fl-profile-loadout"
        aria-label="道具箱與裝備配置"
      >
        <Gear embedded />
      </section>

      {/* HGSS Theme & Save Data Settings */}
      <section
        className="fl-profile-preferences"
        aria-labelledby="preferences-title"
      >
        <h2 id="preferences-title">卡帶版本設定與存檔備份</h2>
        <div className="fl-preference-row fl-preference-theme">
          <div>
            <span>卡帶配色主題</span>
            <small>隨時切換《心金 HeartGold》暖金復古或《魂銀 SoulSilver》夜藍配色</small>
          </div>
          <div className="fl-theme-options" role="group" aria-label="外觀主題">
            <button
              type="button"
              aria-pressed={mounted && resolvedTheme !== "dark"}
              onClick={() => setTheme("light")}
            >
              <Sun size={15} aria-hidden="true" />
              心金 HeartGold
            </button>
            <button
              type="button"
              aria-pressed={mounted && resolvedTheme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={15} aria-hidden="true" />
              魂銀 SoulSilver
            </button>
          </div>
        </div>
        <div className="fl-preference-row">
          <div>
            <span>冒險存檔備份</span>
            <small>匯出完整 JSON 備份或試算表專用 CSV 紀錄檔</small>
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
            <span>訓練家帳戶</span>
            <small>{user?.email || "私人釣魚日誌"}</small>
          </div>
          <button
            type="button"
            className="fl-preference-action"
            onClick={() => void account()}
            disabled={busy || !config?.firebase}
          >
            <LogOut size={15} aria-hidden="true" />
            {busy ? "連接中…" : user ? "登出帳戶" : "Google 登入"}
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
