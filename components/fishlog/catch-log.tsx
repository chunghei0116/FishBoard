"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Clock3,
  MapPin,
  ArrowRight,
  Search,
  X,
  ArrowUpDown,
  LayoutList,
  Table2,
  SlidersHorizontal,
} from "lucide-react";
import type { Catch, Species } from "@/data/types";
import { filterCatches, speciesName, catchTimeLabel } from "@/lib/fish-log";
import PixelFish from "./pixel-fish";

type SortKey = "date" | "length" | "weight";
type SortDir = "desc" | "asc";

function formatWeight(weight?: number) {
  if (!weight) return "—";
  if (weight >= 1000) return `${(weight / 1000).toFixed(2)} kg`;
  return `${weight} g`;
}

export function CatchRows({
  catches,
  species,
  view = "table",
}: {
  catches: Catch[];
  species: Species[];
  view?: "table" | "compact";
}) {
  return (
    <div className={`fl-catch-list fl-catch-list-${view}`}>
      {view === "table" && catches.length > 0 && (
        <div className="fl-table-head" aria-hidden="true">
          <span>標本</span>
          <span>魚種</span>
          <span>日期與時段</span>
          <span>出沒釣點</span>
          <span>長度</span>
          <span>重量</span>
          <span>屬性／釣組</span>
          <span />
        </div>
      )}
      {catches.map((c) => {
        const fish = species.find((s) => s.id === c.speciesId);
        if (!fish) return null;
        const gearLabel = c.gearName || c.lure || c.rod;
        const periodLabel = catchTimeLabel(c);
        return (
          <Link href={`/catches/${c.id}`} className="fl-catch-row" key={c.id}>
            <PixelFish species={fish} />
            <div className="fl-catch-name">
              <b>{speciesName(fish)}</b>
              {fish.chineseName && fish.englishName && (
                <span>{fish.englishName}</span>
              )}
            </div>
            <span className="fl-catch-time">
              <Clock3 size={13} aria-hidden="true" />
              <time>
                {c.date}
                {periodLabel && ` · ${periodLabel}`}
              </time>
            </span>
            <span className="fl-catch-location">
              <MapPin size={13} aria-hidden="true" />
              {c.location}
            </span>
            <span className="fl-catch-length">
              {c.length ?? "—"} <small>cm</small>
            </span>
            <span className="fl-catch-weight">{formatWeight(c.weight)}</span>
            <span className="fl-catch-gear">
              {c.period === "evening" ? (
                <span className="hgss-badge hgss-badge-night mr-1">夜釣</span>
              ) : c.period === "morning" ? (
                <span className="hgss-badge hgss-badge-morning mr-1">朝釣</span>
              ) : null}
              {gearLabel ? (
                <span className="fl-table-pill">{gearLabel}</span>
              ) : !c.period ? (
                "—"
              ) : null}
            </span>
            <ArrowRight className="fl-card-arrow" size={16} aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}

export default function CatchLog({
  catches,
  species,
}: {
  catches: Catch[];
  species: Species[];
}) {
  const [query, setQuery] = useState("");
  const [selectedSpecies, setSpecies] = useState("");
  const [location, setLocation] = useState("");
  const [year, setYear] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [view, setView] = useState<"table" | "compact">("table");

  const filtered = useMemo(() => {
    const base = filterCatches(catches, {
      species: selectedSpecies,
      location,
      year,
    }).filter((c) => {
      const fish = species.find((s) => s.id === c.speciesId);
      const text = [
        c.location,
        c.gearName,
        c.lure,
        fish?.chineseName,
        fish?.englishName,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return text.includes(query.trim().toLocaleLowerCase());
    });

    if (sortKey === "date" && sortDir === "desc") return base;

    return [...base].sort((a, b) => {
      let diff = 0;
      if (sortKey === "date") {
        diff = a.date.localeCompare(b.date);
      } else if (sortKey === "length") {
        diff = (a.length ?? -1) - (b.length ?? -1);
      } else if (sortKey === "weight") {
        diff = (a.weight ?? -1) - (b.weight ?? -1);
      }
      return sortDir === "asc" ? diff : -diff;
    });
  }, [catches, species, selectedSpecies, location, year, query, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  return (
    <section id="catch-log" className="fl-log">
      <div className="fl-section-header fl-log-title">
        <div>
          <span className="fl-eyebrow">ADVENTURE LOG // CATCH RECORDS</span>
          <h2>冒險漁獲紀錄</h2>
        </div>
        <div className="fl-log-header-right">
          <span className="hgss-badge hgss-badge-water" aria-live="polite">
            {filtered.length} / {catches.length} 筆
          </span>
          <div className="fl-view-switch" role="group" aria-label="檢視模式">
            <button
              type="button"
              aria-pressed={view === "table"}
              onClick={() => setView("table")}
              title="表格檢視"
            >
              <Table2 size={14} aria-hidden="true" />
              <span>表格</span>
            </button>
            <button
              type="button"
              aria-pressed={view === "compact"}
              onClick={() => setView("compact")}
              title="精簡清單"
            >
              <LayoutList size={14} aria-hidden="true" />
              <span>清單</span>
            </button>
          </div>
        </div>
      </div>

      <div className="fl-filter-bar">
        <label className="fl-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜尋漁獲"
            placeholder="搜尋魚種、釣點或路亞裝備…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="fl-filter-options">
          <label className="fl-filter-field">
            <span>魚種</span>
            <select
              aria-label="按魚種篩選"
              value={selectedSpecies}
              onChange={(e) => setSpecies(e.target.value)}
            >
              <option value="">全部魚種</option>
              {species
                .filter((s) => catches.some((c) => c.speciesId === s.id))
                .map((s) => (
                  <option value={s.id} key={s.id}>
                    {speciesName(s)}
                  </option>
                ))}
            </select>
          </label>
          <label className="fl-filter-field">
            <span>地點</span>
            <select
              aria-label="按地點篩選"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            >
              <option value="">全部地點</option>
              {[...new Set(catches.map((c) => c.location))].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="fl-filter-field">
            <span>年份</span>
            <select
              aria-label="按年份篩選"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="">全部年份</option>
              {[...new Set(catches.map((c) => c.date.slice(0, 4)))]
                .sort()
                .reverse()
                .map((y) => (
                  <option key={y}>{y}</option>
                ))}
            </select>
          </label>
          <button
            type="button"
            className="fl-clear-filter"
            disabled={!selectedSpecies && !location && !year && !query}
            onClick={() => {
              setSpecies("");
              setLocation("");
              setYear("");
              setQuery("");
            }}
          >
            <X size={14} aria-hidden="true" />
            <span>清除篩選</span>
          </button>
        </div>
      </div>

      {catches.length > 0 && (
        <div className="fl-sort-bar" role="group" aria-label="排序方式">
          <span className="fl-sort-label">
            <SlidersHorizontal size={12} aria-hidden="true" />
            排序
          </span>
          {(
            [
              ["date", "日期"],
              ["length", "長度"],
              ["weight", "重量"],
            ] as const
          ).map(([key, label]) => {
            const active = sortKey === key;
            return (
              <button
                key={key}
                type="button"
                className={`fl-sort-chip${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => toggleSort(key)}
              >
                {label}
                <ArrowUpDown size={11} aria-hidden="true" />
                {active && <small>{sortDir === "desc" ? "↓" : "↑"}</small>}
              </button>
            );
          })}
        </div>
      )}

      <CatchRows catches={filtered} species={species} view={view} />

      {!filtered.length && (
        <div className="fl-empty">
          <h2>
            {catches.length
              ? "呢個篩選條件暫時未搵到漁獲紀錄。"
              : "水邊冒險由第一尾魚開始！"}
          </h2>
          <p>
            {catches.length
              ? "試下轉其他魚種、釣點或者年份再搵。"
              : "點擊上方「收竿紀錄」，解鎖你嘅第一格魚類圖鑑！"}
          </p>
        </div>
      )}
    </section>
  );
}
