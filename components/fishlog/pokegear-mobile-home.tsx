"use client";

import Link from "next/link";
import { useState } from "react";
import type { HKStationReading, HKWeatherPayload } from "@/lib/hk-weather";
import { formatHKTime, type StationCurrent } from "@/lib/hk-currents";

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
  catchCount: number;
  speciesCount: number;
  onSelectStation: (stationId: string) => void;
  onQuickAdd: () => void;
  onLogin: () => void;
}

/* Crisp 16-bit NDS HeartGold-inspired pixel-art SVGs (24x24 pixel grid) */
function PixelRodIcon() {
  return (
    <svg viewBox="0 0 24 24" className="pg-pixel-svg" shapeRendering="crispEdges" aria-hidden="true">
      {/* Rod shaft */}
      <rect x="3" y="18" width="2" height="3" fill="#8B5A2B" />
      <rect x="4" y="17" width="2" height="2" fill="#A06A35" />
      <rect x="6" y="15" width="2" height="2" fill="#1E3A5F" />
      <rect x="8" y="13" width="2" height="2" fill="#2B5B84" />
      <rect x="10" y="11" width="2" height="2" fill="#2B5B84" />
      <rect x="12" y="9" width="2" height="2" fill="#3B82F6" />
      <rect x="14" y="7" width="2" height="2" fill="#60A5FA" />
      <rect x="16" y="5" width="2" height="2" fill="#93C5FD" />
      {/* Reel */}
      <rect x="6" y="17" width="3" height="3" fill="#CBD5E1" />
      <rect x="7" y="18" width="1" height="1" fill="#475569" />
      {/* Line */}
      <rect x="17" y="7" width="1" height="6" fill="#E2E8F0" />
      {/* Red & white bobber */}
      <rect x="16" y="13" width="3" height="2" fill="#EF4444" />
      <rect x="16" y="15" width="3" height="2" fill="#FFFFFF" />
      {/* Water splash */}
      <rect x="13" y="17" width="2" height="1" fill="#7DD3FC" />
      <rect x="15" y="18" width="5" height="1" fill="#38BDF8" />
      <rect x="20" y="17" width="2" height="1" fill="#7DD3FC" />
      <rect x="14" y="19" width="7" height="1" fill="#0EA5E9" />
    </svg>
  );
}

function PixelLogbookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="pg-pixel-svg" shapeRendering="crispEdges" aria-hidden="true">
      {/* Book shadow & back */}
      <rect x="5" y="3" width="13" height="18" fill="#134E4A" />
      {/* Book cover */}
      <rect x="6" y="4" width="11" height="16" fill="#2DD4BF" />
      <rect x="6" y="4" width="11" height="2" fill="#5EEAD4" />
      {/* Spiral rings */}
      <rect x="4" y="6" width="3" height="1" fill="#E2E8F0" />
      <rect x="4" y="9" width="3" height="1" fill="#E2E8F0" />
      <rect x="4" y="12" width="3" height="1" fill="#E2E8F0" />
      <rect x="4" y="15" width="3" height="1" fill="#E2E8F0" />
      <rect x="4" y="18" width="3" height="1" fill="#E2E8F0" />
      {/* Page edge */}
      <rect x="17" y="5" width="2" height="14" fill="#FEF3C7" />
      {/* Fish emblem */}
      <rect x="9" y="10" width="5" height="3" fill="#0F766E" />
      <rect x="14" y="11" width="1" height="1" fill="#0F766E" />
      <rect x="8" y="11" width="1" height="1" fill="#0F766E" />
      <rect x="10" y="11" width="1" height="1" fill="#CCFBF1" />
      {/* Silver hook */}
      <rect x="19" y="11" width="1" height="5" fill="#CBD5E1" />
      <rect x="18" y="16" width="3" height="1" fill="#CBD5E1" />
      <rect x="20" y="14" width="1" height="2" fill="#CBD5E1" />
    </svg>
  );
}

function PixelDexIcon() {
  return (
    <svg viewBox="0 0 24 24" className="pg-pixel-svg" shapeRendering="crispEdges" aria-hidden="true">
      {/* Hardcover outline */}
      <rect x="4" y="3" width="15" height="18" fill="#78350F" />
      {/* Spine */}
      <rect x="5" y="4" width="2" height="16" fill="#B45309" />
      {/* Golden cover */}
      <rect x="7" y="4" width="11" height="16" fill="#F59E0B" />
      <rect x="7" y="4" width="11" height="2" fill="#FCD34D" />
      {/* Brass corners */}
      <rect x="16" y="4" width="2" height="2" fill="#FEF08A" />
      <rect x="16" y="18" width="2" height="2" fill="#FEF08A" />
      {/* Page edge */}
      <rect x="19" y="5" width="1" height="14" fill="#FEF3C7" />
      {/* Blue pixel fish badge */}
      <rect x="10" y="9" width="5" height="4" fill="#0284C7" />
      <rect x="11" y="10" width="3" height="2" fill="#38BDF8" />
      <rect x="9" y="10" width="1" height="2" fill="#0369A1" />
      <rect x="15" y="9" width="1" height="4" fill="#0369A1" />
      <rect x="11" y="10" width="1" height="1" fill="#FFFFFF" />
    </svg>
  );
}

function PixelMapIcon() {
  return (
    <svg viewBox="0 0 24 24" className="pg-pixel-svg" shapeRendering="crispEdges" aria-hidden="true">
      {/* Folded parchment border */}
      <rect x="3" y="5" width="18" height="14" fill="#14532D" />
      {/* Water base */}
      <rect x="4" y="6" width="16" height="12" fill="#38BDF8" />
      {/* Fold crease */}
      <rect x="9" y="6" width="1" height="12" fill="#0284C7" />
      <rect x="14" y="6" width="1" height="12" fill="#0284C7" />
      {/* HK land islands */}
      <rect x="5" y="8" width="4" height="4" fill="#4ADE80" />
      <rect x="10" y="7" width="4" height="5" fill="#22C55E" />
      <rect x="15" y="9" width="4" height="4" fill="#4ADE80" />
      <rect x="10" y="13" width="3" height="3" fill="#86EFAC" />
      <rect x="6" y="14" width="3" height="2" fill="#4ADE80" />
      {/* Red map pin */}
      <rect x="15" y="4" width="3" height="3" fill="#EF4444" />
      <rect x="16" y="4" width="1" height="1" fill="#FCA5A5" />
      <rect x="16" y="7" width="1" height="3" fill="#E2E8F0" />
      {/* Mini brass compass */}
      <rect x="4" y="13" width="4" height="4" fill="#F59E0B" />
      <rect x="5" y="14" width="2" height="2" fill="#FEF3C7" />
    </svg>
  );
}

function PixelWaveIcon() {
  return (
    <svg viewBox="0 0 16 12" className="pg-wave-svg" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="7" width="14" height="3" fill="#0EA5E9" />
      <rect x="2" y="5" width="4" height="2" fill="#38BDF8" />
      <rect x="8" y="4" width="5" height="3" fill="#38BDF8" />
      <rect x="3" y="4" width="2" height="1" fill="#E0F2FE" />
      <rect x="9" y="3" width="3" height="1" fill="#E0F2FE" />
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
  catchCount,
  speciesCount,
  onSelectStation,
  onQuickAdd,
  onLogin,
}: PokegearMobileHomeProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const displayTemp = selectedReading.temperature ?? weather.temperature;
  const tideSpan = Math.max(0.4, tideHigh - tideLow);
  const tidePercent = Math.round(
    Math.max(8, Math.min(100, ((selectedTide.tideMeters - tideLow) / tideSpan) * 100)),
  );
  const hasWarning = weather.warnings.length > 0;

  return (
    <main className="pg-shell" aria-label="Fishboard 心金觸控主選單">
      {/* Top Pokégear Pixel Status Bar */}
      <div className="pg-status-bar">
        <button
          type="button"
          className="pg-station-btn"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((v) => !v)}
        >
          <span className="pg-sun-dot" aria-hidden="true" />
          <b>{selectedReading.station.name}</b>
          <span>{displayTemp !== null ? `${displayTemp}°` : "--°"}</span>
          <small aria-hidden="true">{pickerOpen ? "▴" : "▾"}</small>
        </button>

        <div className="pg-status-right">
          {hasWarning ? (
            <span className="pg-warn-badge is-alert">
              ! {weather.warnings[0].name}
            </span>
          ) : (
            <span className="pg-warn-badge">
              <i aria-hidden="true" />
              {weatherLoading ? "更新中" : "無警告"}
            </span>
          )}
          <span className="pg-clock">{formatHKTime(nowMs)}</span>
        </div>
      </div>

      {/* Quick Coastal Station Picker (toggled from status bar) */}
      {pickerOpen && (
        <div className="pg-station-drawer" role="region" aria-label="選擇香港沿岸測站">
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

      {/* Slim Pokégear Header Strip */}
      <div className="pg-subbar">
        <span className="pg-subbar-title">POKÉGEAR · HK WATERS</span>
        <Link href="/settings" className="pg-settings-link">
          設定與裝備 ▸
        </Link>
      </div>

      {/* 2x2 HeartGold Touch Menu Tiles */}
      <section className="pg-tile-grid" aria-label="主要功能選單">
        {isLoggedIn ? (
          <button
            type="button"
            className="pg-tile pg-tile-blue"
            onClick={onQuickAdd}
          >
            <span className="pg-tile-art">
              <PixelRodIcon />
            </span>
            <b>記錄漁獲</b>
            <small>{selectedReading.station.name}</small>
          </button>
        ) : (
          <button
            type="button"
            className="pg-tile pg-tile-blue"
            disabled={loginBusy || loginDisabled}
            onClick={onLogin}
          >
            <span className="pg-tile-art">
              <PixelRodIcon />
            </span>
            <b>{loginBusy ? "登入中…" : "登入記錄"}</b>
            <small>GOOGLE</small>
          </button>
        )}

        <Link href="/journal" className="pg-tile pg-tile-teal">
          <span className="pg-tile-art">
            <PixelLogbookIcon />
          </span>
          <b>漁獲日誌</b>
          <small>{isLoggedIn ? `${catchCount} 筆記錄` : "查看日誌"}</small>
        </Link>

        <Link href="/collection" className="pg-tile pg-tile-amber">
          <span className="pg-tile-art">
            <PixelDexIcon />
          </span>
          <b>魚種圖鑑</b>
          <small>{isLoggedIn ? `${speciesCount} 種已解鎖` : "像素圖鑑"}</small>
        </Link>

        <Link href="/map" className="pg-tile pg-tile-green">
          <span className="pg-tile-art">
            <PixelMapIcon />
          </span>
          <b>釣獲地圖</b>
          <small>香港釣點</small>
        </Link>
      </section>

      {/* Bottom RPG HP-Bar Style Tide Gauge Box */}
      <section className="pg-tide-box" aria-label="即時潮汐狀態">
        <div className="pg-tide-head">
          <div className="pg-tide-title">
            <strong>
              {selectedTide.phase} {selectedTide.tideMeters.toFixed(2)}m
            </strong>
            {weather.humidity !== null && (
              <span>濕度 {weather.humidity}%</span>
            )}
          </div>
          <PixelWaveIcon />
        </div>

        <div
          className="pg-hp-track"
          role="progressbar"
          aria-label="潮位高度"
          aria-valuenow={tidePercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="pg-hp-fill" style={{ width: `${tidePercent}%` }} />
        </div>

        <div className="pg-tide-foot">
          <span>
            高潮 {tideHigh.toFixed(1)}m · 低潮 {tideLow.toFixed(1)}m
          </span>
          <span>{selectedReading.station.region}</span>
        </div>
      </section>
    </main>
  );
}
