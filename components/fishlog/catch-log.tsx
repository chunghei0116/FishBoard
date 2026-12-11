"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import type { Catch, Species } from "@/data/types";
import {
  buildSpeciesRecordPins,
  filterCatches,
  speciesName,
  type SpeciesRecordPin,
} from "@/lib/fish-log";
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
      {catches.map((c, index) => {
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
          <Link
            href={`/catches/${c.id}`}
            className="fl-catch-row"
            key={c.id}
            style={{ "--row-index": Math.min(index, 8) } as CSSProperties}
          >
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
              <div className="fl-catch-top">
                <h2 className="fl-catch-title">{speciesName(fish)}</h2>
                {metrics && <span className="fl-catch-metrics">{metrics}</span>}
              </div>
              <span className="fl-catch-sub">{subline}</span>
            </div>
            <span className="fl-catch-chevron" aria-hidden="true">
              <ChevronRight size={15} strokeWidth={1.7} />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

const SPECIMEN_PIN_COLORS = ["#1A4B8C", "#2E627A", "#465D75", "#1F426B"];

function pinTiltDeg(speciesId: string, isLongest: boolean) {
  if (isLongest) return -0.4;
  let hash = 0;
  for (let i = 0; i < speciesId.length; i++) {
    hash = (hash * 31 + speciesId.charCodeAt(i)) % 997;
  }
  const normalized = (hash % 11) / 10 - 0.5; // -0.5 .. +0.5
  return Number((normalized * 3.2).toFixed(2));
}

function TrophyCorkboard({
  pins,
  isFiltered,
}: {
  pins: SpeciesRecordPin[];
  isFiltered: boolean;
}) {
  if (!pins.length) return null;

  const maxLength = pins.reduce(
    (max, pin) => (pin.length && pin.length > max ? pin.length : max),
    0,
  );
  const midLength =
    maxLength > 0 ? Number((maxLength / 2).toFixed(maxLength % 2 ? 1 : 0)) : 0;

  return (
    <section
      className="fl-corkboard-section"
      aria-labelledby="corkboard-title"
    >
      <div className="fl-corkboard-head">
        <div>
          <h2 id="corkboard-title">個人紀錄標本板</h2>
          <p>
            {isFiltered
              ? "目前篩選魚種最長紀錄 · 按實際體長比例"
              : "各魚種最長紀錄 · 按實際體長比例"}
          </p>
        </div>
        <span className="fl-corkboard-badge fl-tabular">
          {maxLength > 0 ? `最長 ${maxLength} cm` : `${pins.length} 種魚`}
        </span>
      </div>

      <div className="fl-cork-frame">
        <div className="fl-cork-surface">
          <div className="fl-cork-pins" role="list" aria-label="各魚種最長紀錄比例展示">
            {pins.map((pin, index) => {
              const name = speciesName(pin.species);
              const tackColor = pin.isLongestOverall
                ? "#1A4B8C"
                : SPECIMEN_PIN_COLORS[(index + 1) % SPECIMEN_PIN_COLORS.length];
              const tilt = pinTiltDeg(pin.species.id, pin.isLongestOverall);
              const lengthText = pin.length ? `${pin.length} cm` : "未記長度";

              return (
                <Link
                  key={pin.species.id}
                  href={`/catches/${pin.record.id}`}
                  role="listitem"
                  className={`fl-cork-pin${pin.isLongestOverall ? " is-pb" : ""}`}
                  style={
                    {
                      "--pin-ratio": pin.ratio,
                      "--pin-tilt": `${tilt}deg`,
                      "--tack-color": tackColor,
                    } as CSSProperties
                  }
                  aria-label={`${name} 最長紀錄 ${lengthText}，點擊查看詳情`}
                  data-ratio={pin.ratio}
                  data-length={pin.length ?? ""}
                >
                  <span className="fl-cork-tack" aria-hidden="true" />
                  <div className="fl-cork-fish-stage">
                    <PixelFish species={pin.species} className="fl-cork-fish" />
                  </div>
                  <span className="fl-cork-tag">
                    <strong>{name}</strong>
                    <small className="fl-tabular">
                      {pin.isLongestOverall && (
                        <span className="fl-cork-crown" aria-hidden="true">
                          ★
                        </span>
                      )}
                      {lengthText}
                    </small>
                  </span>
                </Link>
              );
            })}
          </div>

          {maxLength > 0 && (
            <div className="fl-cork-ruler-wrap" aria-hidden="true">
              <div className="fl-cork-ruler">
                <div className="fl-cork-ruler-bar">
                  <span className="fl-cork-tick is-start" />
                  <span className="fl-cork-tick is-q1" />
                  <span className="fl-cork-tick is-mid" />
                  <span className="fl-cork-tick is-q3" />
                  <span className="fl-cork-tick is-end" />
                </div>
                <div className="fl-cork-ruler-labels fl-tabular">
                  <span>0</span>
                  <span>{midLength} cm</span>
                  <span>{maxLength} cm</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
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

  const recordPins = useMemo(
    () => buildSpeciesRecordPins(species, filtered),
    [species, filtered],
  );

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
            <SlidersHorizontal size={13} strokeWidth={1.7} aria-hidden="true" />
            <span>篩選</span>
          </button>
        )}
      </div>

      {(showFilters || hasActiveFilter) && catches.length > 0 && (
        <div className="fl-log-controls">
          <label className="fl-search-box">
            <Search size={16} strokeWidth={1.7} aria-hidden="true" />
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
              <X size={13} strokeWidth={1.7} aria-hidden="true" />
              <span>清除</span>
            </button>
          </div>
        </div>
      )}

      <CatchRows catches={filtered} species={species} />

      <TrophyCorkboard pins={recordPins} isFiltered={hasActiveFilter} />

      {!filtered.length && (
        <div className="fl-empty">
          {!catches.length && (
            <div className="fl-empty-art">
              <Image
                src="/images/editorial/seabream-gyotaku.jpg"
                alt="黑鯛當代魚拓版畫插圖"
                width={1200}
                height={900}
                unoptimized
              />
            </div>
          )}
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
