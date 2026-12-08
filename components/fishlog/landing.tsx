"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Compass,
  Fish,
  Layers,
  Waves,
} from "lucide-react";
import { useLoading } from "./loading-dialog";
import { useFishLog } from "./provider";
import {
  HK_WATER_STATIONS,
  evaluateStationCurrent,
  formatHKTime,
} from "@/lib/hk-currents";

function buildTidePath(nowMs: number) {
  const station = HK_WATER_STATIONS[0];
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 24; i++) {
    const sample = evaluateStationCurrent(
      station,
      nowMs + (i - 6) * 3_600_000,
    );
    const x = (i / 24) * 280;
    const norm = (sample.tideMeters - 0.25) / 2.4;
    const y = 70 - Math.max(0.08, Math.min(0.92, norm)) * 56;
    points.push({ x, y });
  }
  const line = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L280,76 L0,76 Z`;
  const nowPoint = points[6];
  return { line, area, nowPoint };
}

export default function Landing() {
  const { login, loading, config, error } = useFishLog();
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [nowMs] = useState(() => Date.now());
  useLoading(busy, "登入中…", 2);

  const telemetry = useMemo(() => {
    const featured = HK_WATER_STATIONS.slice(0, 3).map((s) =>
      evaluateStationCurrent(s, nowMs),
    );
    return {
      timeLabel: formatHKTime(nowMs),
      primary: featured[0],
      featured,
      curve: buildTidePath(nowMs),
    };
  }, [nowMs]);

  async function signIn() {
    setBusy(true);
    setLoginError("");
    try {
      await login();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setLoginError(
        code === "auth/popup-closed-by-user"
          ? "登入視窗已關閉，可以再試一次。"
          : code === "auth/unauthorized-domain"
            ? "網站登入網址尚未授權。"
            : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="fl-landing fl-landing-luminous">
      {/* Bioluminescent Ocean Current Streamlines Backdrop */}
      <svg
        className="fl-streamlines-bg"
        viewBox="0 0 1440 760"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fl-stream-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--fl-cyan)" stopOpacity="0" />
            <stop offset="38%" stopColor="var(--fl-cyan)" stopOpacity="0.45" />
            <stop offset="72%" stopColor="var(--fl-emerald)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--fl-emerald)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fl-stream-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--fl-emerald)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--fl-cyan)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--fl-cyan)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-60,480 C240,380 420,560 720,420 C1020,280 1180,360 1500,240"
          fill="none"
          stroke="url(#fl-stream-1)"
          strokeWidth="1.6"
        />
        <path
          d="M-80,530 C260,430 460,610 760,468 C1050,330 1210,415 1520,295"
          fill="none"
          stroke="url(#fl-stream-1)"
          strokeWidth="1"
          opacity="0.7"
        />
        <path
          d="M-40,585 C300,485 510,650 820,510 C1100,385 1260,465 1520,360"
          fill="none"
          stroke="url(#fl-stream-2)"
          strokeWidth="1"
        />
        <path
          d="M-40,390 C280,310 520,470 840,340 C1120,225 1280,290 1500,180"
          fill="none"
          stroke="url(#fl-stream-2)"
          strokeWidth="0.9"
        />
      </svg>

      <div className="fl-landing-grid">
        <section className="fl-landing-hero" aria-label="Fishboard 簡介與登入">
          <div className="fl-live-pill">
            <span className="fl-live-pulse" aria-hidden="true" />
            <span>LIVE · {telemetry.primary.station.name}</span>
            <b>+{telemetry.primary.tideMeters.toFixed(2)}m</b>
            <small>
              {telemetry.primary.phase} · {telemetry.primary.speedKnots.toFixed(1)} kt
            </small>
          </div>

          <h1>
            追蹤每一股海流，
            <br />
            記下每一尾漁獲<span>。</span>
          </h1>
          <p className="fl-landing-lead">
            專為香港水域打造的極簡釣魚遙測與私人日誌。結合實時海流粒子、結構化漁獲資料表、AI 像素魚標本館與 3D 釣組快照。
          </p>

          <div className="fl-landing-cta">
            <button
              className="fl-google-login fl-google-primary"
              disabled={busy || loading || !config?.firebase}
              onClick={() => void signIn()}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path
                  fill="#4285F4"
                  d="M22 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.6a4.8 4.8 0 0 1-2.1 3.2v2.7h3.5c2-1.8 3-4.4 3-7.8Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.8 0 5.1-.9 7-2.4l-3.5-2.7c-.9.6-2.1.9-3.5.9-2.7 0-5-1.8-5.8-4.3H2.6v2.8A10.5 10.5 0 0 0 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.2 13.5a6.3 6.3 0 0 1 0-3V7.7H2.6a10 10 0 0 0 0 8.6l3.6-2.8Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 6.2c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 12 2a10.5 10.5 0 0 0-9.4 5.7l3.6 2.8C7 8 9.3 6.2 12 6.2Z"
                />
              </svg>
              {loading
                ? "準備登入…"
                : busy
                  ? "正在連接 Google…"
                  : "使用 Google 登入"}
            </button>
            <Link href="/" className="fl-landing-secondary">
              瀏覽香港即時水域 <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <p className="fl-login-note">
            私人帳戶資料完全隔離，支援隨時匯出 JSON 備份。
          </p>

          {!loading && !config?.firebase && (
            <p className="fl-login-error" role="status">
              Google 登入設定中，請稍後再試。
            </p>
          )}
          {(loginError || error) && (
            <p className="fl-login-error" role="alert">
              {loginError || error}
            </p>
          )}
        </section>

        {/* Glassmorphic Telemetry Product Preview */}
        <aside className="fl-landing-preview" aria-label="即時水域遙測預覽">
          <div className="fl-preview-window">
            <header className="fl-preview-bar">
              <span>HK WATERS // TELEMETRY</span>
              <time>{telemetry.timeLabel} HKT</time>
            </header>
            <div className="fl-preview-curve">
              <div className="fl-preview-curve-head">
                <div>
                  <small>{telemetry.primary.station.channel}</small>
                  <strong>{telemetry.primary.station.name}</strong>
                </div>
                <span className="fl-phase-pill">{telemetry.primary.phase}</span>
              </div>
              <svg viewBox="0 0 280 76" aria-hidden="true">
                <defs>
                  <linearGradient id="fl-tide-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--fl-cyan)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--fl-cyan)" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="fl-tide-stroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--fl-cyan)" />
                    <stop offset="100%" stopColor="var(--fl-emerald)" />
                  </linearGradient>
                </defs>
                <path d={telemetry.curve.area} fill="url(#fl-tide-fill)" />
                <path
                  d={telemetry.curve.line}
                  fill="none"
                  stroke="url(#fl-tide-stroke)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle
                  cx={telemetry.curve.nowPoint.x}
                  cy={telemetry.curve.nowPoint.y}
                  r="4"
                  fill="var(--fl-cyan)"
                />
              </svg>
            </div>
            <div className="fl-preview-stations">
              {telemetry.featured.map((item) => (
                <div key={item.station.id} className="fl-preview-station-row">
                  <span>{item.station.name}</span>
                  <small>{item.compassLabel} {item.bearingDeg}°</small>
                  <b>{item.speedKnots.toFixed(1)} kt</b>
                </div>
              ))}
            </div>
          </div>

          <div className="fl-landing-pillars">
            <div>
              <Waves size={15} aria-hidden="true" />
              <b>實時水流</b>
              <span>8 大香港水道流向</span>
            </div>
            <div>
              <Layers size={15} aria-hidden="true" />
              <b>結構化表格</b>
              <span>排序篩選與裝備快照</span>
            </div>
            <div>
              <Fish size={15} aria-hidden="true" />
              <b>像素標本館</b>
              <span>AI 透明像素魚圖鑑</span>
            </div>
            <div>
              <Compass size={15} aria-hidden="true" />
              <b>3D 釣組與地圖</b>
              <span>GLB 裝備與釣點標記</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
