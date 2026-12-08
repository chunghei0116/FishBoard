"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowDown, ArrowUpRight, Waves } from "lucide-react";
import { summarizeSpecies, sortCatches, speciesName } from "@/lib/fish-log";
import { useFishLog } from "./provider";
import Aquarium from "./aquarium";
import CatchLog from "./catch-log";

export default function Home({ className = "" }: { className?: string }) {
  const { data, loading } = useFishLog();
  const root = useRef<HTMLDivElement>(null);
  const species = summarizeSpecies(data.species, data.catches);
  const longest = data.catches.reduce((max, c) => Math.max(max, c.length ?? 0), 0);
  const latest = sortCatches(data.catches)[0];

  return (
    <div ref={root} className={`fl-home fl-home-telemetry overflow-x-hidden w-full max-w-full ${className}`}>
      <section className="fh-hero fh-hero-compact" aria-labelledby="home-title">
        <div className="fh-hero-copy">
          <span className="fl-eyebrow">ANGLING LOGBOOK // PERSONAL ARCHIVE</span>
          <h1 id="home-title">在水邊，留下好故事<span>。</span></h1>
          <p>每一次拋竿、每一尾上水與當日釣組，都整齊收錄於你的私人水域檔案。</p>
        </div>
        <div className="fh-hero-actions">
          <a className="fh-button fh-button-secondary" href="#catch-log">
            瀏覽紀錄 <ArrowDown size={15} aria-hidden="true" />
          </a>
          <Link className="fh-button" href="/">
            <Waves size={15} aria-hidden="true" /> 香港實時水域
          </Link>
          <Link className="fh-text-link" href="/collection">
            探索圖鑑 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="fh-collection" aria-labelledby="collection-title" aria-busy={loading}>
        <header className="fh-section-heading">
          <div>
            <h2 id="collection-title">深海像素水族箱與總覽</h2>
            <p>每個已解鎖魚種都會游進這片水域，輕觸即可查看標本紀錄。</p>
          </div>
          <Link href="/collection" className="fh-text-link">
            探索圖鑑 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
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
            <p>{loading ? "讀取你的收藏…" : `已收藏 ${species.length} 個魚種`}</p>
          </Link>

          <Link className="fh-summary fh-summary-light" href="/collection">
            <span>
              最長紀錄 <ArrowUpRight size={17} aria-hidden="true" />
            </span>
            <strong>
              {loading || !longest ? "—" : longest}
              <small>厘米</small>
            </strong>
            <p>
              {loading
                ? "讀取你的紀錄…"
                : latest
                  ? `最近出釣 · ${latest.date}`
                  : "下一次，創下你的紀錄。"}
            </p>
          </Link>
        </div>

        {!!species.length && !loading && (
          <div className="fh-species-strip" aria-label="已解鎖魚種快捷列">
            <span className="fh-strip-label">UNLOCKED</span>
            <div className="fh-strip-pills">
              {species.slice(0, 12).map((s) => (
                <Link key={s.id} href={`/species/${s.id}`} className="fh-species-pill">
                  <span>{speciesName(s)}</span>
                  <small>{s.totalCaught}</small>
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
