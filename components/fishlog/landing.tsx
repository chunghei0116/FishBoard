"use client";
import { useEffect, useState } from "react";
import { BookOpen, Fish, PlusCircle } from "lucide-react";
import { useLoading } from "./loading-dialog";
import { useFishLog } from "./provider";
import type { HKWeatherPayload } from "@/lib/hk-weather";

export default function Landing() {
  const { login, loading, config, error } = useFishLog();
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [weatherText, setWeatherText] = useState("");
  useLoading(busy, "登入中…", 2);

  useEffect(() => {
    let active = true;
    fetch("/api/weather")
      .then((r) => (r.ok ? (r.json() as Promise<HKWeatherPayload>) : null))
      .then((payload) => {
        if (!active || !payload) return;
        const primary = payload.stations[0];
        const temp = primary?.temperature ?? payload.temperature;
        if (primary && temp !== null) {
          setWeatherText(`${primary.station.name} ${temp}°C`);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
    <main className="fl-guest-main">
      <section className="fl-guest-card" aria-label="Fishboard 釣魚日誌登入">
        {weatherText && <span className="fl-guest-weather">{weatherText}</span>}

        <div>
          <h1>釣魚日誌</h1>
          <p className="mt-2">
            專為香港釣手設計的極簡個人釣魚紀錄。落到碼頭，十幾秒記低每一尾漁獲。
          </p>
        </div>

        <div className="fl-guest-points">
          <div>
            <PlusCircle size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>單頁直落，影相填魚名體長即存檔</span>
          </div>
          <div>
            <Fish size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>直覺時間軸漁獲清單，一目了然</span>
          </div>
          <div>
            <BookOpen size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>自動整理魚種圖鑑、個人紀錄與常用釣具</span>
          </div>
        </div>

        <button
          type="button"
          className="fl-google-btn"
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

        <p className="fl-login-note">
          私人日誌資料完全隔離，隨時匯出 CSV / JSON 備份。
        </p>

        {!loading && !config?.firebase && (
          <p className="fl-login-error" role="status">
            Google 登入尚未設定，請稍後再試。
          </p>
        )}
        {(loginError || error) && (
          <p className="fl-login-error" role="alert">
            {loginError || error}
          </p>
        )}
      </section>
    </main>
  );
}
