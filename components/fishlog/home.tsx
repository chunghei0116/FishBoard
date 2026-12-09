"use client";

import Link from "next/link";
import { useRef } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Backpack,
  BookOpen,
  MapPin,
  NotebookPen,
  Waves,
} from "lucide-react";
import { summarizeSpecies, sortCatches, speciesName } from "@/lib/fish-log";
import { useFishLog } from "./provider";
import Aquarium from "./aquarium";
import CatchLog from "./catch-log";

export default function Home({ className = "" }: { className?: string }) {
  const { data, loading, user } = useFishLog();
  const root = useRef<HTMLDivElement>(null);
  const species = summarizeSpecies(data.species, data.catches);
  const longest = data.catches.reduce((max, c) => Math.max(max, c.length ?? 0), 0);
  const latest = sortCatches(data.catches)[0];

  const spotCounts = new Map<string, number>();
  for (const c of data.catches) {
    const loc = c.location?.trim();
    if (loc) spotCounts.set(loc, (spotCounts.get(loc) || 0) + 1);
  }
  const topSpot =
    [...spotCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "待探索水域";

  const expTotal = data.catches.length * 100 + species.length * 150;
  const trainerLevel = Math.min(99, Math.max(1, Math.floor(expTotal / 250) + 1));
  const expPct = Math.round(((expTotal % 250) / 250) * 100);
  const rankTitle =
    trainerLevel >= 25
      ? "城都釣神"
      : trainerLevel >= 15
        ? "資深磯釣手"
        : trainerLevel >= 8
          ? "海灣達人"
          : trainerLevel >= 3
            ? "海岸冒險家"
            : "新手釣手";

  return (
    <div ref={root} className={`fl-home fl-home-telemetry overflow-x-hidden w-full max-w-full ${className}`}>
      {/* HGSS Trainer Card (釣手名片) + Johto Menu */}
      <section className="hgss-trainer-card" aria-labelledby="home-title">
        <div className="hgss-trainer-banner">
          <div className="hgss-trainer-banner-title">
            <span>釣手名片 · TRAINER CARD</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hgss-badge hgss-badge-silver">{rankTitle}</span>
            <span className="hgss-trainer-lv">Lv.{loading ? "--" : trainerLevel}</span>
          </div>
        </div>

        <div className="hgss-trainer-body">
          <div className="min-w-0">
            <h1 id="home-title" className="text-2xl sm:text-3xl font-bold">
              {user?.displayName || "城都釣手"} 的水域冒險日誌
            </h1>
            <p className="mt-1.5 text-sm text-[var(--hgss-ink-soft)] leading-relaxed">
              每一次拋竿、每一尾上水同當日釣組，都完整收錄於你嘅心金／魂銀釣魚圖鑑。
            </p>

            <div className="hgss-trainer-grid">
              <div className="hgss-trainer-stat">
                <span>總釣獲數</span>
                <strong>{loading ? "—" : `${data.catches.length} 尾`}</strong>
              </div>
              <div className="hgss-trainer-stat">
                <span>最大魚紀錄 (PB)</span>
                <strong>{loading || !longest ? "—" : `${longest} cm`}</strong>
              </div>
              <div className="hgss-trainer-stat">
                <span>最常去釣點</span>
                <strong className="is-zh">{loading ? "—" : topSpot}</strong>
              </div>
              <div className="hgss-trainer-stat">
                <span>圖鑑解鎖</span>
                <strong>{loading ? "—" : `${species.length} 種`}</strong>
              </div>
            </div>

            <div className="mt-4">
              <div className="hgss-hp-wrap">
                <div className="hgss-hp-head">
                  <span>釣手經驗值 · 距離下一級 Lv.{Math.min(99, trainerLevel + 1)}</span>
                  <strong>{loading ? "—" : `${expTotal % 250} / 250 EXP`}</strong>
                </div>
                <div
                  className="hgss-hp-shell"
                  role="progressbar"
                  aria-label="釣手升級經驗值"
                  aria-valuenow={loading ? 0 : expPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span className="hgss-hp-tag">EXP</span>
                  <div className="hgss-hp-track">
                    <div
                      className="hgss-hp-fill is-gold"
                      style={{ width: `${loading ? 0 : Math.max(8, expPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Johto Lower-Screen 4-Tile Navigation Menu */}
            <nav className="hgss-johto-dock" aria-label="城都功能選單">
              <Link href="/collection" className="hgss-johto-tile is-gold">
                <span>魚類圖鑑</span>
                <BookOpen size={17} aria-hidden="true" />
              </Link>
              <a href="#catch-log" className="hgss-johto-tile is-ocean">
                <span>漁獲紀錄</span>
                <NotebookPen size={17} aria-hidden="true" />
              </a>
              <Link href="/map" className="hgss-johto-tile is-green">
                <span>城都地圖</span>
                <MapPin size={17} aria-hidden="true" />
              </Link>
              <Link href="/settings" className="hgss-johto-tile is-silver">
                <span>道具箱</span>
                <Backpack size={17} aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </div>
      </section>

      {/* Aquarium + Summary Bento */}
      <section className="fh-collection" aria-labelledby="collection-title" aria-busy={loading}>
        <header className="fh-section-heading">
          <div>
            <span className="fl-eyebrow">JOHTO HABITAT // AQUARIUM</span>
            <h2 id="collection-title">像素水族箱與冒險統計</h2>
            <p>已收服嘅魚種都會游進水箱，輕觸游魚即可打開圖鑑資料。</p>
          </div>
          <div className="flex items-center gap-3">
            <Link className="hgss-btn hgss-btn-parchment hgss-btn-sm" href="/">
              <Waves size={14} aria-hidden="true" /> 香港水域
            </Link>
            <a className="hgss-btn hgss-btn-parchment hgss-btn-sm" href="#catch-log">
              跳至紀錄 <ArrowDown size={14} aria-hidden="true" />
            </a>
          </div>
        </header>

        <div className="fh-bento grid-flow-dense">
          <section className="fh-tank-panel" aria-label="我的像素水族箱">
            <div className="fh-tank-title">
              <h3>我的像素水族箱</h3>
              <span>輕觸游魚，查看收藏</span>
            </div>
            {loading ? (
              <div className="fh-tank-loading" role="status">
                讀取你的像素水族箱…
              </div>
            ) : (
              <Aquarium species={species} total={data.catches.length} />
            )}
          </section>

          <Link className="fh-summary fh-summary-blue" href="#catch-log">
            <span>
              漁獲紀錄 <ArrowUpRight size={17} aria-hidden="true" />
            </span>
            <strong>
              {loading ? "—" : data.catches.length}
              <small>筆</small>
            </strong>
            <p>{loading ? "讀取你的收藏…" : `已解鎖 ${species.length} 個魚種圖鑑`}</p>
          </Link>

          <Link className="fh-summary fh-summary-light" href="/collection">
            <span>
              最長紀錄 (PB) <ArrowUpRight size={17} aria-hidden="true" />
            </span>
            <strong>
              {loading || !longest ? "—" : longest}
              <small>cm</small>
            </strong>
            <p>
              {loading
                ? "讀取你的紀錄…"
                : latest
                  ? `最近出釣 · ${latest.date}`
                  : "下一次出釣，創下你的新紀錄！"}
            </p>
          </Link>
        </div>

        {!!species.length && !loading && (
          <div className="fh-species-strip" aria-label="已解鎖魚種快捷列">
            <span className="fh-strip-label">FISHDEX</span>
            <div className="fh-strip-pills">
              {species.slice(0, 12).map((s, idx) => (
                <Link key={s.id} href={`/species/${s.id}`} className="fh-species-pill">
                  <small>#{String(idx + 1).padStart(3, "0")}</small>
                  <span>{speciesName(s)}</span>
                  <small>×{s.totalCaught}</small>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="fh-archive">
        {loading ? (
          <section id="catch-log" role="status" className="fh-loading">
            讀取你的漁獲紀錄…
          </section>
        ) : (
          <CatchLog {...data} />
        )}
      </div>
    </div>
  );
}
