"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowUpRight, Compass, ShieldCheck } from "lucide-react";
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
      {/* Asymmetric Editorial Split Hero */}
      <section className="fl-guest-hero" aria-label="Fishboard 釣魚日誌登入">
        <div className="fl-guest-copy">
          <span className="fl-guest-eyebrow fl-tabular">
            {weatherText ? `香港沿岸實時 · ${weatherText}` : "香港沿岸個人釣魚誌"}
          </span>

          <h1 className="fl-guest-headline">
            把每一次拋竿，
            <br />
            收進你的海岸誌。
          </h1>

          <p className="fl-guest-lead">
            專為香港釣手打造的私人漁獲紀錄。落到碼頭，十幾秒記低魚種、體長與當刻海風。
          </p>

          <div className="fl-guest-cta-wrap">
            <button
              type="button"
              className="fl-google-btn"
              disabled={busy || loading || !config?.firebase}
              onClick={() => void signIn()}
            >
              <span className="fl-google-emblem" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="17" height="17">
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
              </span>
              <span className="fl-google-label">
                {loading
                  ? "準備登入…"
                  : busy
                    ? "正在連接 Google…"
                    : "使用 Google 登入"}
              </span>
              <span className="fl-google-trail" aria-hidden="true">
                <ArrowUpRight size={15} strokeWidth={1.8} />
              </span>
            </button>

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
          </div>
        </div>

        <figure className="fl-guest-visual">
          <div className="fl-guest-photo-frame">
            <Image
              src="/images/editorial/saikung-pier-hero.jpg"
              alt="西貢清晨石碼頭與倚靠礁石的釣竿"
              width={1600}
              height={1200}
              priority
            />
          </div>
          <figcaption className="fl-guest-caption">
            <span>西貢東岸晨霧 · 碼頭實地隨手記</span>
          </figcaption>
        </figure>
      </section>

      {/* Asymmetric 3-Cell Editorial Bento */}
      <section className="fl-guest-bento" aria-label="核心體驗特色">
        <article className="fl-bento-card fl-bento-specimen">
          <div className="fl-bento-specimen-art">
            <Image
              src="/images/editorial/seabream-gyotaku.jpg"
              alt="普魯士鈷藍黑鯛當代魚拓版畫"
              width={1200}
              height={900}
            />
          </div>
          <div className="fl-bento-specimen-body">
            <h2>魚種圖鑑與比例標本</h2>
            <p>
              新釣獲魚種自動整理入冊，按實際體長比例釘上個人標本板，清晰重溫每一尾突破。
            </p>
          </div>
        </article>

        <article className="fl-bento-card fl-bento-tinted">
          <span className="fl-bento-icon" aria-hidden="true">
            <Compass size={18} strokeWidth={1.6} />
          </span>
          <div>
            <h2>碼頭十幾秒快記</h2>
            <p>
              單頁直落表單，單手揀相、辨識魚種與輸入體長即可存檔，不耽誤下一個潮水。
            </p>
          </div>
        </article>

        <article className="fl-bento-card fl-bento-ledger">
          <span className="fl-bento-icon" aria-hidden="true">
            <ShieldCheck size={18} strokeWidth={1.6} />
          </span>
          <div className="fl-bento-ledger-copy">
            <h2>私人日誌 · 完整自主</h2>
            <p>
              所有原相與釣點紀錄按帳戶獨立隔離，隨時一鍵匯出 CSV 或 JSON 永久保存。
            </p>
          </div>
        </article>
      </section>
    </main>
  );
}
