"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Camera,
} from "lucide-react";
import { useFishLog } from "./provider";
import {
  summarizeSpecies,
  sortCatches,
  speciesName,
  catchTimeLabel,
} from "@/lib/fish-log";
import PixelFish from "./pixel-fish";
import DeleteCatch from "./delete-catch";

const CatchEditor = dynamic(() => import("./add-catch"), { ssr: false });

type CollectionSort = "recent" | "count" | "length";

const WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

function formatWeightKg(weightGrams?: number) {
  if (!weightGrams || weightGrams <= 0) return "";
  const kg = weightGrams / 1000;
  return `${Number(kg.toFixed(2))} kg`;
}

function formatMonthDay(isoDate: string) {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [, m, d] = parts;
  return `${m}月${d}日`;
}

function formatDateWithWeekday(isoDate: string) {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const dateObj = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS[dateObj.getUTCDay()];
  return `${m}月${d}日 (${weekday})`;
}

/** Go back to the actual previous in-app page when available; otherwise follow the Link href fallback. */
function handleSmartBack(event: React.MouseEvent<HTMLAnchorElement>) {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  if (typeof window !== "undefined" && window.history.length > 1) {
    const sameOriginReferrer =
      !document.referrer ||
      document.referrer.startsWith(window.location.origin);
    if (sameOriginReferrer) {
      event.preventDefault();
      window.history.back();
    }
  }
}

/* ==========================================================================
   04 · 魚種圖鑑 (Collection) — Matches Prototype 04
   ========================================================================== */
export function Collection() {
  const { data, loading } = useFishLog();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<CollectionSort>("recent");

  const allSpecies = useMemo(
    () => summarizeSpecies(data.species, data.catches),
    [data.species, data.catches],
  );

  const visibleSpecies = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const matched = q
      ? allSpecies.filter((s) =>
          [s.chineseName, s.englishName, s.scientificName]
            .join(" ")
            .toLocaleLowerCase()
            .includes(q),
        )
      : allSpecies;

    return [...matched].sort((a, b) => {
      if (sortBy === "count") return b.totalCaught - a.totalCaught;
      if (sortBy === "length") return (b.bestLength ?? 0) - (a.bestLength ?? 0);
      return (b.firstCaughtDate || "").localeCompare(a.firstCaughtDate || "");
    });
  }, [allSpecies, query, sortBy]);

  return (
    <div>
      <h1 className="fl-page-title">魚種圖鑑</h1>
      <span className="fl-dex-progress-pill" aria-live="polite">
        已收集 {allSpecies.length} 種
      </span>

      {allSpecies.length > 0 && (
        <>
          <label className="fl-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜尋魚種"
              placeholder="搜尋魚種名稱…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <div className="fl-dex-pills" role="group" aria-label="圖鑑排序">
            {(
              [
                ["recent", "全部"],
                ["count", "釣獲最多"],
                ["length", "最長紀錄"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`fl-dex-pill${sortBy === key ? " is-active" : ""}`}
                aria-pressed={sortBy === key}
                onClick={() => setSortBy(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="fl-collection">
        {visibleSpecies.map((fish) => (
          <Link className="fl-species-card" key={fish.id} href={`/species/${fish.id}`}>
            <div className="fl-species-stage">
              <PixelFish species={fish} />
            </div>
            <h2>{speciesName(fish)}</h2>
            <p className="fl-species-sub">{fish.totalCaught} 條</p>
            <p className="fl-species-sub">
              {fish.bestLength ? `最長 ${fish.bestLength} cm` : "未記體長"}
            </p>
          </Link>
        ))}
      </div>

      {!visibleSpecies.length && !loading && (
        <div className="fl-empty">
          <h2>{allSpecies.length ? "找不到符合的魚種" : "尚未收集任何魚種"}</h2>
          <p>
            {allSpecies.length
              ? "試試其他搜尋關鍵字。"
              : "新增第一筆漁獲後，專屬魚種圖鑑便會自動出現在這裡。"}
          </p>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   05 · 單一魚種頁 (SpeciesDetail) — Matches Prototype 05
   ========================================================================== */
export function SpeciesDetail({ id }: { id: string }) {
  const { data, loading } = useFishLog();
  const fish = summarizeSpecies(data.species, data.catches).find(
    (s) => s.id === id,
  );
  if (loading && !fish) return null;
  if (!fish) return <Missing />;

  const speciesCatches = sortCatches(
    data.catches.filter((c) => c.speciesId === id),
  );
  const maxWeight = speciesCatches.reduce(
    (max, c) => Math.max(max, c.weight ?? 0),
    0,
  );
  const maxLength = fish.bestLength ?? 0;

  return (
    <div>
      <header className="fl-subpage-bar">
        <Link
          className="fl-back"
          href="/collection"
          aria-label="返回上一頁"
          onClick={handleSmartBack}
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
          <span>返回</span>
        </Link>
        <div className="fl-subpage-title">
          <span>{speciesName(fish)}</span>
          {(fish.scientificName || (fish.chineseName && fish.englishName)) && (
            <span className="fl-subpage-title-sub">
              {fish.scientificName || fish.englishName}
            </span>
          )}
        </div>
        <span className="fl-bar-action flex items-center justify-end" aria-hidden="true">
          <Bookmark size={18} strokeWidth={1.8} />
        </span>
      </header>

      <div className="fl-species-hero-card">
        <PixelFish species={fish} />
      </div>

      <div className="fl-species-stat-grid">
        <div className="fl-species-stat-box">
          <span>總數</span>
          <strong>{fish.totalCaught} 條</strong>
        </div>
        <div className="fl-species-stat-box">
          <span>最長</span>
          <strong>{maxLength ? `${maxLength} cm` : "—"}</strong>
        </div>
        <div className="fl-species-stat-box">
          <span>最重</span>
          <strong>{maxWeight ? formatWeightKg(maxWeight) : "—"}</strong>
        </div>
      </div>

      <h2 className="fl-section-label">捕獲記錄 ({speciesCatches.length})</h2>
      <div className="fl-history-card">
        {speciesCatches.map((c) => {
          const isPB = Boolean(maxLength > 0 && c.length === maxLength);
          const metrics = [
            c.length ? `${c.length} cm` : "",
            formatWeightKg(c.weight),
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <Link key={c.id} href={`/catches/${c.id}`} className="fl-history-row">
              <div>
                <b>
                  {formatMonthDay(c.date)} · {c.location}
                </b>
                <small>{metrics || "未記錄尺寸"}</small>
              </div>
              {isPB ? (
                <span className="fl-pb-tag">個人紀錄</span>
              ) : (
                <ChevronRight size={16} color="var(--fl-subtle)" aria-hidden="true" />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   03 · 漁獲詳情 (CatchDetail) — Matches Prototype 03
   ========================================================================== */
export function CatchDetail({ id }: { id: string }) {
  const [editing, setEditing] = useState(false);
  const [showPixelHero, setShowPixelHero] = useState(false);
  const { data, loading } = useFishLog();
  const record = data.catches.find((c) => c.id === id);
  const fish = data.species.find((s) => s.id === record?.speciesId);
  if (loading && (!record || !fish)) return null;
  if (!record || !fish) return <Missing />;

  const timeText = catchTimeLabel(record);
  const subtitle = [
    `${formatMonthDay(record.date)}${timeText ? ` ${timeText}` : ""}`,
    record.location,
  ]
    .filter(Boolean)
    .join(" · ");

  const specRows: Array<[string, string]> = [
    ["體長", record.length ? `${record.length} cm` : "未記錄"],
    ["重量", formatWeightKg(record.weight) || "未記錄"],
    ["日期", formatDateWithWeekday(record.date)],
    ["地點", record.location],
  ];

  return (
    <div>
      <header className="fl-subpage-bar">
        <Link
          className="fl-back"
          href="/journal#catch-log"
          aria-label="返回上一頁"
          onClick={handleSmartBack}
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
          <span>返回</span>
        </Link>
        <span className="fl-subpage-title">漁獲詳情</span>
        <button
          type="button"
          className="fl-bar-action"
          onClick={() => setEditing(true)}
        >
          編輯
        </button>
      </header>

      <article className="fl-detail-hero-card">
        <div className="fl-detail-media-stage">
          <figure className="fl-original">
            {record.photo && !showPixelHero ? (
              <img src={record.photo} alt={`${speciesName(fish)}原始魚相`} />
            ) : (
              <div className="fl-original-empty">
                <PixelFish species={fish} />
              </div>
            )}
          </figure>
          {record.photo && (
            <button
              type="button"
              className="fl-media-toggle-pill"
              onClick={() => setShowPixelHero((v) => !v)}
            >
              {showPixelHero ? (
                <>
                  <Camera size={13} aria-hidden="true" />
                  <span>實拍原相</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} aria-hidden="true" />
                  <span>魚種圖鑑</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="fl-detail-body">
          <div className="fl-detail-name-row">
            <h1>{speciesName(fish)}</h1>
            <Link
              href={`/species/${fish.id}`}
              className="fl-detail-pixel"
              aria-label={`查看 ${speciesName(fish)} 魚種圖鑑`}
            >
              <PixelFish species={fish} />
            </Link>
          </div>
          <p className="fl-detail-subtitle">{subtitle}</p>

          <dl className="fl-spec-rows">
            {specRows.map(([label, value]) => (
              <div className="fl-spec-row" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="fl-detail-note-block">
            <h2>備忘筆記</h2>
            <p>{record.note || "未有填寫備忘筆記。"}</p>
          </div>

          <div className="fl-detail-footer-actions">
            <button
              type="button"
              className="fl-edit-catch"
              onClick={() => setEditing(true)}
            >
              編輯記錄
            </button>
            <DeleteCatch id={record.id} name={speciesName(fish)} />
          </div>
        </div>
      </article>

      {editing && (
        <CatchEditor record={record} onClose={() => setEditing(false)} />
      )}
    </div>
  );
}

function Missing() {
  return (
    <div className="fl-empty">
      <h1>找不到這筆記錄</h1>
      <p>記錄可能尚未同步，或者連結已經失效。</p>
      <Link href="/">返回釣魚日誌</Link>
    </div>
  );
}
