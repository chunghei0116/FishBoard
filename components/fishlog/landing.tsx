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
import { HpProgressBar, RetroCard, TypeBadge } from "./hgss-ui";
import {
  HK_WATER_STATIONS,
  evaluateStationCurrent,
  formatHKTime,
} from "@/lib/hk-currents";

export default function Landing() {
  const { login, loading, config, error } = useFishLog();
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [nowMs] = useState(() => Date.now());
  useLoading(busy, "正在連接釣魚冒險存檔…", 2);

  const telemetry = useMemo(() => {
    const featured = HK_WATER_STATIONS.slice(0, 3).map((s) =>
      evaluateStationCurrent(s, nowMs),
    );
    return {
      timeLabel: formatHKTime(nowMs),
      primary: featured[0],
      featured,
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
      <div className="fl-landing-grid">
        <section className="fl-landing-hero" aria-label="Fishboard 簡介與登入">
          <div className="fl-live-pill">
            <TypeBadge tone="gold">HEARTGOLD</TypeBadge>
            <span>LIVE · {telemetry.primary.station.name}</span>
            <b>+{telemetry.primary.tideMeters.toFixed(2)}m</b>
            <small>{telemetry.primary.phase}</small>
          </div>

          <h1>
            歡迎來到香港海域，
            <br />
            展開你的釣手圖鑑<span>！</span>
          </h1>
          <RetroCard showCaret className="mt-4 mb-6">
            <p className="m-0 text-sm leading-7">
              「野生的海魚正在香港各個水道出沒！登入即可開啟你的專屬<strong>釣手名片</strong>、<strong>魚類圖鑑</strong>、<strong>城都釣點地圖</strong>同<strong>道具箱</strong>。」
            </p>
          </RetroCard>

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
                ? "準備冒險存檔…"
                : busy
                  ? "正在連接 Google…"
                  : "▶ 使用 Google 登入冒險"}
            </button>
            <Link href="/" className="fl-landing-secondary">
              先睇香港實時水域 <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <p className="fl-login-note">
            私人釣魚日誌存檔完全隔離，隨時支援匯出 JSON / CSV 備份。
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

        <aside className="fl-landing-preview" aria-label="即時水域遙測預覽">
          <div className="fl-preview-window">
            <header className="fl-preview-bar">
              <span>POKÉGEAR // HK WATERS</span>
              <time>{telemetry.timeLabel} HKT</time>
            </header>
            <div className="fl-preview-curve">
              <div className="fl-preview-curve-head">
                <div>
                  <small>{telemetry.primary.station.channel}</small>
                  <strong>{telemetry.primary.station.name}</strong>
                </div>
                <TypeBadge tone="water">{telemetry.primary.phase}</TypeBadge>
              </div>
              <HpProgressBar
                value={Math.round((telemetry.primary.tideMeters / 2.6) * 100)}
                tag="TIDE"
                tone="ocean"
                label="實時潮位"
                valueText={`${telemetry.primary.tideMeters.toFixed(2)}m`}
              />
            </div>
            <div className="fl-preview-stations">
              {telemetry.featured.map((item, idx) => (
                <div key={item.station.id} className="fl-preview-station-row">
                  <span>
                    <small>R0{idx + 1} · </small>
                    {item.station.name}
                  </span>
                  <small>{item.compassLabel} {item.bearingDeg}°</small>
                  <b>{item.speedKnots.toFixed(1)} kt</b>
                </div>
              ))}
            </div>
          </div>

          <div className="fl-landing-pillars">
            <div>
              <Waves size={16} aria-hidden="true" />
              <b>城都水域潮汐</b>
              <span>8 大香港沿岸實時氣溫與潮位</span>
            </div>
            <div>
              <Layers size={16} aria-hidden="true" />
              <b>釣手名片與紀錄</b>
              <span>累積經驗升級與個人 PB</span>
            </div>
            <div>
              <Fish size={16} aria-hidden="true" />
              <b>魚類圖鑑 Fishdex</b>
              <span>AI 像素魚標本與剪影解鎖</span>
            </div>
            <div>
              <Compass size={16} aria-hidden="true" />
              <b>城都地圖與道具箱</b>
              <span>路線釣點標記與 3D 釣組</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
