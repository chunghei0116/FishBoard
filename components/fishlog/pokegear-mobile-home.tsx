"use client";

import Link from "next/link";
import { useState } from "react";
import type { HKStationReading, HKWeatherPayload } from "@/lib/hk-weather";
import { formatHKTime, type StationCurrent } from "@/lib/hk-currents";
import { HpProgressBar, TypeBadge } from "./hgss-ui";
import { ThemeSwitch } from "./theme";

interface PokegearMobileHomeProps {
  weather: HKWeatherPayload;
  weatherLoading: boolean;
  selectedReading: HKStationReading;
  selectedTide: StationCurrent;
  tideHigh: number;
  tideLow: number;
  nowMs: number;
  isLoggedIn: boolean;
  loginBusy: boolean;
  loginDisabled: boolean;
  trainerName: string;
  trainerLevel: number;
  trainerRank: string;
  expPct: number;
  catchCount: number;
  speciesCount: number;
  bestLength: number;
  topSpot: string;
  onSelectStation: (stationId: string) => void;
  onQuickAdd: () => void;
  onLogin: () => void;
  onOpenMenu: () => void;
}

/* ============================================================================
   High-Craft 32x32 NDS Gen 4 (Pokémon HeartGold) Pixel-Art Illustrations
   ============================================================================ */

function PixelSunIcon() {
  return (
    <svg viewBox="0 0 12 12" className="pg-sun-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="0" width="2" height="2" fill="#FDE047" />
      <rect x="5" y="10" width="2" height="2" fill="#FDE047" />
      <rect x="0" y="5" width="2" height="2" fill="#FDE047" />
      <rect x="10" y="5" width="2" height="2" fill="#FDE047" />
      <rect x="2" y="2" width="1" height="1" fill="#FACC15" />
      <rect x="9" y="2" width="1" height="1" fill="#FACC15" />
      <rect x="2" y="9" width="1" height="1" fill="#FACC15" />
      <rect x="9" y="9" width="1" height="1" fill="#FACC15" />
      <rect x="4" y="3" width="4" height="6" fill="#FACC15" />
      <rect x="3" y="4" width="6" height="4" fill="#FACC15" />
      <rect x="4" y="4" width="3" height="3" fill="#FEF08A" />
    </svg>
  );
}

function PixelRodArt() {
  return (
    <svg viewBox="0 0 32 32" className="pg-tile-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="24" width="4" height="4" fill="#262B34" />
      <rect x="5" y="25" width="2" height="2" fill="#9C6635" />
      <rect x="6" y="22" width="4" height="4" fill="#262B34" />
      <rect x="7" y="23" width="2" height="2" fill="#C4884E" />
      <rect x="8" y="19" width="4" height="4" fill="#262B34" />
      <rect x="9" y="20" width="2" height="2" fill="#2A4D7A" />
      <rect x="11" y="16" width="3" height="4" fill="#262B34" />
      <rect x="12" y="17" width="1" height="2" fill="#4679B5" />
      <rect x="13" y="13" width="3" height="4" fill="#262B34" />
      <rect x="14" y="14" width="1" height="2" fill="#5D96D4" />
      <rect x="15" y="10" width="3" height="4" fill="#262B34" />
      <rect x="16" y="11" width="1" height="2" fill="#7AB4EE" />
      <rect x="17" y="7" width="3" height="4" fill="#262B34" />
      <rect x="18" y="8" width="1" height="2" fill="#9FD0FA" />
      <rect x="19" y="5" width="3" height="3" fill="#262B34" />
      <rect x="20" y="6" width="1" height="1" fill="#E0F2FE" />
      <rect x="14" y="16" width="1" height="1" fill="#FCD34D" />
      <rect x="17" y="12" width="1" height="1" fill="#FCD34D" />
      <rect x="20" y="8" width="1" height="1" fill="#FCD34D" />
      <rect x="10" y="22" width="5" height="5" fill="#262B34" />
      <rect x="11" y="23" width="3" height="3" fill="#CBD5E1" />
      <rect x="11" y="23" width="2" height="1" fill="#F8FAFC" />
      <rect x="12" y="24" width="2" height="2" fill="#64748B" />
      <rect x="14" y="25" width="2" height="1" fill="#E6A82E" />
      <rect x="22" y="6" width="1" height="2" fill="#E2E8F0" />
      <rect x="23" y="8" width="1" height="4" fill="#E2E8F0" />
      <rect x="22" y="12" width="1" height="5" fill="#E2E8F0" />
      <rect x="20" y="16" width="5" height="7" fill="#262B34" />
      <rect x="19" y="17" width="7" height="5" fill="#262B34" />
      <rect x="20" y="17" width="5" height="3" fill="#E84848" />
      <rect x="21" y="17" width="2" height="1" fill="#FCA5A5" />
      <rect x="20" y="20" width="5" height="2" fill="#F8FAFC" />
      <rect x="22" y="21" width="3" height="1" fill="#CBD5E1" />
      <rect x="16" y="22" width="2" height="2" fill="#BAE6FD" />
      <rect x="27" y="22" width="2" height="2" fill="#BAE6FD" />
      <rect x="18" y="24" width="9" height="2" fill="#E0F2FE" />
      <rect x="17" y="25" width="11" height="2" fill="#7DD3FC" />
      <rect x="19" y="27" width="7" height="1" fill="#3B8EA5" />
    </svg>
  );
}

function PixelLogbookArt() {
  return (
    <svg viewBox="0 0 32 32" className="pg-tile-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="7" y="4" width="17" height="24" fill="#262B34" />
      <rect x="5" y="7" width="3" height="18" fill="#262B34" />
      <rect x="8" y="5" width="15" height="22" fill="#F4F0E0" />
      <rect x="8" y="5" width="15" height="2" fill="#FFFDF7" />
      <rect x="21" y="5" width="2" height="22" fill="#D4C3A3" />
      <rect x="8" y="25" width="15" height="2" fill="#C2AE88" />
      <rect x="11" y="9" width="9" height="1" fill="#5C7699" />
      <rect x="11" y="12" width="9" height="1" fill="#5C7699" />
      <rect x="11" y="15" width="7" height="1" fill="#5C7699" />
      <rect x="11" y="18" width="9" height="1" fill="#5C7699" />
      <rect x="11" y="21" width="6" height="1" fill="#5C7699" />
      <rect x="6" y="7" width="3" height="2" fill="#E2E8F0" />
      <rect x="6" y="11" width="3" height="2" fill="#E2E8F0" />
      <rect x="6" y="15" width="3" height="2" fill="#E2E8F0" />
      <rect x="6" y="19" width="3" height="2" fill="#E2E8F0" />
      <rect x="6" y="23" width="3" height="2" fill="#E2E8F0" />
      <rect x="24" y="12" width="3" height="11" fill="#262B34" />
      <rect x="22" y="20" width="6" height="4" fill="#262B34" />
      <rect x="25" y="13" width="1" height="9" fill="#E2E8F0" />
      <rect x="23" y="21" width="4" height="2" fill="#CBD5E1" />
    </svg>
  );
}

function PixelDexArt() {
  return (
    <svg viewBox="0 0 32 32" className="pg-tile-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="6" y="4" width="20" height="24" fill="#262B34" />
      <rect x="7" y="5" width="3" height="22" fill="#8C4B1A" />
      <rect x="8" y="6" width="1" height="20" fill="#B5682B" />
      <rect x="10" y="5" width="14" height="22" fill="#C97B2E" />
      <rect x="10" y="5" width="14" height="2" fill="#E8A654" />
      <rect x="11" y="7" width="12" height="17" fill="#B66B24" />
      <rect x="10" y="24" width="14" height="3" fill="#FEF3C7" />
      <rect x="21" y="5" width="3" height="3" fill="#FDE047" />
      <rect x="21" y="21" width="3" height="3" fill="#FDE047" />
      <rect x="13" y="11" width="7" height="7" fill="#262B34" />
      <rect x="12" y="13" width="9" height="3" fill="#262B34" />
      <rect x="20" y="12" width="2" height="5" fill="#262B34" />
      <rect x="13" y="13" width="7" height="3" fill="#3B8EA5" />
      <rect x="14" y="12" width="5" height="5" fill="#3B8EA5" />
      <rect x="14" y="12" width="4" height="2" fill="#7AC4D8" />
      <rect x="20" y="13" width="1" height="3" fill="#3B8EA5" />
      <rect x="14" y="13" width="1" height="1" fill="#FFFFFF" />
      <rect x="15" y="14" width="1" height="1" fill="#262B34" />
    </svg>
  );
}

function PixelMapArt() {
  return (
    <svg viewBox="0 0 32 32" className="pg-tile-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="9" width="24" height="18" fill="#262B34" />
      <rect x="5" y="10" width="7" height="16" fill="#F4F0E0" />
      <rect x="12" y="10" width="8" height="16" fill="#E6E0C8" />
      <rect x="20" y="10" width="7" height="16" fill="#F4F0E0" />
      <rect x="6" y="11" width="6" height="14" fill="#5CB5CC" />
      <rect x="12" y="11" width="8" height="14" fill="#3B8EA5" />
      <rect x="20" y="11" width="6" height="14" fill="#5CB5CC" />
      <rect x="8" y="13" width="4" height="5" fill="#48C058" />
      <rect x="12" y="12" width="7" height="6" fill="#369E45" />
      <rect x="20" y="14" width="4" height="5" fill="#48C058" />
      <rect x="13" y="19" width="5" height="4" fill="#68D477" />
      <rect x="6" y="6" width="9" height="9" fill="#262B34" />
      <rect x="7" y="7" width="7" height="7" fill="#E6A82E" />
      <rect x="8" y="8" width="5" height="5" fill="#FFFBEB" />
      <rect x="10" y="8" width="1" height="3" fill="#E84848" />
      <rect x="20" y="4" width="6" height="6" fill="#262B34" />
      <rect x="21" y="5" width="4" height="4" fill="#E84848" />
      <rect x="22" y="10" width="2" height="5" fill="#262B34" />
    </svg>
  );
}

function PixelWaveArt() {
  return (
    <svg viewBox="0 0 24 16" className="pg-wave-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="9" width="20" height="5" fill="#262B34" />
      <rect x="4" y="6" width="8" height="4" fill="#262B34" />
      <rect x="12" y="4" width="9" height="6" fill="#262B34" />
      <rect x="3" y="10" width="18" height="3" fill="#3B8EA5" />
      <rect x="5" y="7" width="6" height="3" fill="#5BBAD4" />
      <rect x="13" y="5" width="7" height="5" fill="#5BBAD4" />
      <rect x="6" y="6" width="3" height="2" fill="#E0F2FE" />
      <rect x="14" y="5" width="4" height="2" fill="#E0F2FE" />
    </svg>
  );
}

export default function PokegearMobileHome({
  weather,
  weatherLoading,
  selectedReading,
  selectedTide,
  tideHigh,
  tideLow,
  nowMs,
  isLoggedIn,
  loginBusy,
  loginDisabled,
  trainerName,
  trainerLevel,
  trainerRank,
  expPct,
  catchCount,
  speciesCount,
  bestLength,
  topSpot,
  onSelectStation,
  onQuickAdd,
  onLogin,
  onOpenMenu,
}: PokegearMobileHomeProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const displayTemp = selectedReading.temperature ?? weather.temperature;
  const tideSpan = Math.max(0.4, tideHigh - tideLow);
  const tidePercent = Math.round(
    Math.max(10, Math.min(100, ((selectedTide.tideMeters - tideLow) / tideSpan) * 100)),
  );
  const hasWarning = weather.warnings.length > 0;

  return (
    <div className="pg-device" aria-label="Fishboard 心金 Pokégear 主選單">
      {/* NDS Top Bezel: Slim HKO Weather Status Strip */}
      <div className="pg-top-strip">
        <button
          type="button"
          className="pg-weather-trigger"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((v) => !v)}
        >
          <PixelSunIcon />
          <span>
            {selectedReading.station.name}{" "}
            <b>{displayTemp !== null ? `${displayTemp}°` : "--°"}</b>
          </span>
          <span className="pg-sep" aria-hidden="true">·</span>
          <span className={hasWarning ? "pg-warn-text is-alert" : "pg-warn-text"}>
            {hasWarning
              ? weather.warnings[0].name
              : weatherLoading
                ? "更新中"
                : "無警告"}
          </span>
          <small aria-hidden="true">{pickerOpen ? "▴" : "▾"}</small>
        </button>

        <div className="pg-top-right">
          <ThemeSwitch />
          <span
            className={`pg-status-led${hasWarning ? " is-alert" : ""}`}
            aria-hidden="true"
          />
          <button
            type="button"
            className="pg-menu-btn"
            aria-label="開啟選單與設定"
            onClick={onOpenMenu}
          >
            ☰
          </button>
        </div>
      </div>

      {/* NDS Title Header Bar */}
      <header className="pg-title-bar">
        <strong className="pg-logo">FISHBOARD · HGSS</strong>
        <span className="pg-clock">{formatHKTime(nowMs)}</span>
      </header>

      {/* Expandable 8-Station HKO Picker */}
      {pickerOpen && (
        <div className="pg-station-drawer" role="region" aria-label="切換香港沿岸測站">
          {weather.stations.map((item) => {
            const active = item.station.id === selectedReading.station.id;
            return (
              <button
                key={item.station.id}
                type="button"
                className={active ? "is-active" : ""}
                onClick={() => {
                  onSelectStation(item.station.id);
                  setPickerOpen(false);
                }}
              >
                <span>{item.station.name}</span>
                <small>{item.temperature !== null ? `${item.temperature}°` : "--°"}</small>
              </button>
            );
          })}
        </div>
      )}

      {/* Authentic NDS Lower Touch-Screen Body */}
      <main className="pg-screen">
        {/* Compact Trainer Card (釣手名片) */}
        <section className="pg-trainer-mini" aria-label="釣手名片">
          <div className="pg-trainer-mini-top">
            <div className="pg-trainer-mini-name">
              <TypeBadge tone="gold">Lv.{trainerLevel}</TypeBadge>
              <span>{trainerName}</span>
            </div>
            <TypeBadge tone="silver">{trainerRank}</TypeBadge>
          </div>

          <div className="pg-trainer-mini-stats">
            <div>
              <small>總釣獲</small>
              <strong>{isLoggedIn ? `${catchCount} 尾` : "訪客"}</strong>
            </div>
            <div>
              <small>最大 PB</small>
              <strong>{bestLength ? `${bestLength}cm` : "—"}</strong>
            </div>
            <div>
              <small>常去釣點</small>
              <strong className="is-zh">{isLoggedIn ? topSpot : selectedReading.station.name}</strong>
            </div>
          </div>

          <HpProgressBar
            value={isLoggedIn ? Math.max(12, expPct) : 25}
            tag="EXP"
            tone="gold"
            ariaLabel="釣手升級經驗值"
          />
        </section>

        {/* 2x2 HeartGold Double-Framed Pixel Touch Tiles */}
        <section className="pg-tile-grid" aria-label="城都主要功能選單">
          {isLoggedIn ? (
            <button
              type="button"
              className="pg-tile pg-tile-blue"
              onClick={onQuickAdd}
            >
              <PixelRodArt />
              <b>收竿紀錄</b>
            </button>
          ) : (
            <button
              type="button"
              className="pg-tile pg-tile-blue"
              disabled={loginBusy || loginDisabled}
              onClick={onLogin}
            >
              <PixelRodArt />
              <b>{loginBusy ? "登入中…" : "開始冒險"}</b>
            </button>
          )}

          <Link href="/journal" className="pg-tile pg-tile-teal">
            {isLoggedIn && catchCount > 0 && (
              <span className="pg-tile-count">{catchCount}</span>
            )}
            <PixelLogbookArt />
            <b>漁獲紀錄</b>
          </Link>

          <Link href="/collection" className="pg-tile pg-tile-amber">
            {isLoggedIn && speciesCount > 0 && (
              <span className="pg-tile-count">{speciesCount}</span>
            )}
            <PixelDexArt />
            <b>魚類圖鑑</b>
          </Link>

          <Link href="/map" className="pg-tile pg-tile-green">
            <PixelMapArt />
            <b>城都地圖</b>
          </Link>
        </section>

        {/* Bag / Tackle Box Quick Access Bar */}
        <Link href="/settings" className="pg-bag-bar">
          <span>▶ 道具箱 · 裝備與釣手證</span>
          <TypeBadge tone="gold">BAG</TypeBadge>
        </Link>

        {/* Classic NDS Cream-White Double-Bordered Tide Gauge Dialogue Box */}
        <section className="pg-tide-box" aria-label="即時潮汐高度">
          <div className="pg-tide-head">
            <strong>
              {selectedReading.station.name} · {selectedTide.phase} {selectedTide.tideMeters.toFixed(1)}m
            </strong>
            <PixelWaveArt />
          </div>

          <HpProgressBar
            value={tidePercent}
            tag="TIDE"
            tone="ocean"
            ariaLabel="今日潮位高度"
          />

          <div className="pg-tide-foot">
            <span>
              滿潮 {tideHigh.toFixed(1)}m · 乾潮 {tideLow.toFixed(1)}m
            </span>
            <span>
              {weather.humidity !== null ? `濕度 ${weather.humidity}%` : "即時水域"}{" "}
              <span className="hgss-caret is-blue" aria-hidden="true">▼</span>
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
