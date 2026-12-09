"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Catch, Species } from "@/data/types";
import { filterCatches, speciesName } from "@/lib/fish-log";
import PixelFish from "./pixel-fish";

function formatWeightKg(weightGrams?: number) {
  if (!weightGrams || weightGrams <= 0) return "";
  const kg = weightGrams / 1000;
  return `${Number(kg.toFixed(2))} kg`;
}

function formatShortDate(isoDate: string) {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const currentYear = new Date().getFullYear();
  return y === currentYear ? `${m}月${d}日` : `${y}年${m}月${d}日`;
}

export function CatchRows({
  catches,
  species,
}: {
  catches: Catch[];
  species: Species[];
  view?: "table" | "compact";
}) {
  return (
    <div className="fl-catch-list">
      {catches.map((c) => {
        const fish = species.find((s) => s.id === c.speciesId);
        if (!fish) return null;
        const metrics = [
          c.length ? `${c.length} cm` : "",
          formatWeightKg(c.weight),
        ]
          .filter(Boolean)
          .join(" · ");
        const subline = [c.location, formatShortDate(c.date)]
          .filter(Boolean)
          .join(" · ");

        return (
          <Link href={`/catches/${c.id}`} className="fl-catch-row" key={c.id}>
            <div className="fl-catch-thumb">
              {c.photo ? (
                <img
                  src={c.photo}
                  alt={speciesName(fish)}
                  className="fl-catch-photo"
                  loading="lazy"
                />
              ) : (
                <PixelFish species={fish} />
              )}
            </div>
            <div className="fl-catch-meta">
              <h2 className="fl-catch-title">{speciesName(fish)}</h2>
              {metrics && <span className="fl-catch-metrics">{metrics}</span>}
              <span className="fl-catch-sub">{subline}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function CatchLog({
  catches,
  species,
  speciesCount,
}: {
  catches: Catch[];
  species: Species[];
  speciesCount?: number;
}) {
  const [query, setQuery] = useState("");
  const [selectedSpecies, setSpecies] = useState("");
  const [location, setLocation] = useState("");
  const [year, setYear] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const uniqueSpeciesCount =
    speciesCount ?? new Set(catches.map((c) => c.speciesId)).size;
  const hasActiveFilter = Boolean(query || selectedSpecies || location || year);

  const filtered = useMemo(() => {
    return filterCatches(catches, {
      species: selectedSpecies,
      location,
      year,
    }).filter((c) => {
      if (!query.trim()) return true;
      const fish = species.find((s) => s.id === c.speciesId);
      const text = [
        c.location,
        c.gearName,
        c.lure,
        c.note,
        fish?.chineseName,
        fish?.englishName,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return text.includes(query.trim().toLocaleLowerCase());
    });
  }, [catches, species, selectedSpecies, location, year, query]);

  return (
    <section id="catch-log" className="fl-log">
      <div className="fl-home-meta-row">
        <p className="fl-home-stats-line" aria-live="polite">
          {catches.length} 條漁獲 · {uniqueSpeciesCount} 種魚
          {hasActiveFilter ? `（顯示 ${filtered.length} 條）` : ""}
        </p>

        {catches.length > 0 && (
          <button
            type="button"
            className={`fl-filter-toggle-btn${showFilters || hasActiveFilter ? " is-active" : ""}`}
            aria-expanded={showFilters || hasActiveFilter}
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>篩選</span>
          </button>
        )}
      </div>

      {(showFilters || hasActiveFilter) && catches.length > 0 && (
        <div className="fl-log-controls">
          <label className="fl-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜尋漁獲"
              placeholder="搜尋魚種、地點或備忘…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="fl-filter-row">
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

            <select
              aria-label="按地點篩選"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            >
              <option value="">全部地點</option>
              {[...new Set(catches.map((c) => c.location))].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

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
                  <option key={y} value={y}>
                    {y}年
                  </option>
                ))}
            </select>

            <button
              type="button"
              className="fl-clear-filter"
              disabled={!hasActiveFilter}
              onClick={() => {
                setSpecies("");
                setLocation("");
                setYear("");
                setQuery("");
              }}
            >
              <X size={13} aria-hidden="true" />
              <span>清除</span>
            </button>
          </div>
        </div>
      )}

      <CatchRows catches={filtered} species={species} />

      {!filtered.length && (
        <div className="fl-empty">
          <h2>
            {catches.length ? "找不到符合條件的漁獲" : "還未有漁獲記錄"}
          </h2>
          <p>
            {catches.length
              ? "試試調整魚種、地點或年份篩選條件。"
              : "點擊下方「+ 記錄漁獲」，十幾秒記低你的第一尾魚。"}
          </p>
        </div>
      )}
    </section>
  );
}
