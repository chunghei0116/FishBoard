"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker, StyleSpecification } from "maplibre-gl";
import { useTheme } from "next-themes";
import {
  Menu,
  X,
  Fish,
  Waves,
  NotebookPen,
  BookOpen,
  MapPin,
  Settings,
  Plus,
  LogIn,
  ChevronDown,
  ChevronUp,
  Droplets,
  Sun,
  AlertTriangle,
  ShieldCheck,
  Map as MapIcon,
  ArrowUpRight,
  Thermometer,
} from "lucide-react";
import { useFishLog } from "./provider";
import { ThemeSwitch } from "./theme";
import { journalMapStyle } from "@/lib/map-style";
import { catchMarkerKey, speciesName } from "@/lib/fish-log";
import {
  evaluateStationCurrent,
  type StationCurrent,
} from "@/lib/hk-currents";
import {
  HK_COASTAL_STATIONS,
  fallbackHKOWeather,
  formatWeatherUpdateTime,
  getTideStationForCoastal,
  type HKWeatherPayload,
} from "@/lib/hk-weather";
import "maplibre-gl/dist/maplibre-gl.css";

const AddCatch = dynamic(() => import("./add-catch"), { ssr: false });

const NAV_ITEMS = [
  { href: "/", label: "香港水域", Icon: Waves },
  { href: "/journal", label: "漁獲日誌", Icon: NotebookPen },
  { href: "/collection", label: "魚種圖鑑", Icon: BookOpen },
  { href: "/map", label: "釣獲地圖", Icon: MapPin },
  { href: "/settings", label: "設定與裝備", Icon: Settings },
];

const HK_CENTER: [number, number] = [114.165, 22.305];
const HK_BOUNDS: [[number, number], [number, number]] = [
  [113.75, 22.05],
  [114.55, 22.62],
];

function buildStationTideCurve(station: StationCurrent["station"], centerMs: number) {
  const pts: Array<{ x: number; y: number; m: number; h: number }> = [];
  for (let i = 0; i <= 24; i++) {
    const offset = i - 6;
    const sample = evaluateStationCurrent(station, centerMs + offset * 3_600_000);
    const x = (i / 24) * 300;
    const norm = (sample.tideMeters - 0.25) / 2.4;
    const y = 54 - Math.max(0.08, Math.min(0.92, norm)) * 42;
    pts.push({ x, y, m: sample.tideMeters, h: offset });
  }
  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L300,58 L0,58 Z`;
  const high = pts.reduce((a, b) => (b.m > a.m ? b : a), pts[0]);
  const low = pts.reduce((a, b) => (b.m < a.m ? b : a), pts[0]);
  return { line, area, now: pts[6], high, low };
}

export default function HKWatersDashboard() {
  const { user, data, login, config, loading } = useFishLog();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const mapHost = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const stationMarkersRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const catchMarkersRef = useRef<Marker[]>([]);

  const [isMobile, setIsMobile] = useState(false);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [quickLocation, setQuickLocation] = useState<
    { location: string; latitude: number; longitude: number } | undefined
  >(undefined);
  const [selectedId, setSelectedId] = useState(HK_COASTAL_STATIONS[0].id);
  const [showCatches, setShowCatches] = useState(true);
  const [widgetCollapsed, setWidgetCollapsed] = useState(false);
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loginBusy, setLoginBusy] = useState(false);
  const [weather, setWeather] = useState<HKWeatherPayload>(fallbackHKOWeather);
  const [weatherLoading, setWeatherLoading] = useState(true);

  // Detect mobile viewport for dedicated thumb-friendly mobile layout
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Refresh clock every minute
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Fetch official HKO open weather data (cached server-side for 10 min)
  useEffect(() => {
    let cancelled = false;
    async function loadWeather() {
      try {
        const res = await fetch("/api/weather");
        if (!res.ok) return;
        const json = (await res.json()) as HKWeatherPayload;
        if (!cancelled) setWeather(json);
      } catch {
        // Keep graceful fallback
      } finally {
        if (!cancelled) setWeatherLoading(false);
      }
    }
    void loadWeather();
    const timer = setInterval(() => void loadWeather(), 10 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const selectedReading =
    weather.stations.find((s) => s.station.id === selectedId) ??
    weather.stations[0];

  const selectedStation = selectedReading.station;

  const tideStation = useMemo(
    () => getTideStationForCoastal(selectedStation),
    [selectedStation],
  );

  const selectedTide = useMemo(
    () => evaluateStationCurrent(tideStation, nowMs),
    [tideStation, nowMs],
  );

  const tideCurve = useMemo(
    () => buildStationTideCurve(tideStation, nowMs),
    [tideStation, nowMs],
  );

  const mappedCatches = useMemo(() => {
    if (!user) return [];
    return data.catches.filter((c) => catchMarkerKey(c) !== null);
  }, [user, data.catches]);

  const recentCatches = useMemo(() => {
    if (!user) return [];
    return data.catches.slice(0, 3);
  }, [user, data.catches]);

  const speciesCount = useMemo(
    () => new Set(data.catches.map((c) => c.speciesId)).size,
    [data.catches],
  );

  const shouldMountMap = !isMobile || mobileMapOpen;

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Clean static Hong Kong MapLibre map (NO animated water current canvas)
  useEffect(() => {
    if (!shouldMountMap) return;
    let disposed = false;
    const abort = new AbortController();
    const markers = stationMarkersRef.current;

    async function initMap() {
      try {
        setMapError("");
        setMapReady(false);
        const [M, response] = await Promise.all([
          import("maplibre-gl"),
          fetch("https://tiles.openfreemap.org/styles/positron", {
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
          }),
        ]);
        if (!response.ok) throw new Error("Map unavailable");
        const style = (await response.json()) as StyleSpecification;
        if (disposed || !mapHost.current) return;

        M.setWorkerUrl(
          new URL(
            "maplibre-gl/dist/maplibre-gl-worker.mjs",
            import.meta.url,
          ).toString(),
        );

        const instance = new M.Map({
          container: mapHost.current,
          style: journalMapStyle(style, isDark),
          center: HK_CENTER,
          zoom: isMobile ? 9.8 : 10.6,
          minZoom: 9.2,
          maxZoom: 14.5,
          maxBounds: HK_BOUNDS,
          dragRotate: false,
          locale: {
            "Map.Title": "香港沿岸天氣及釣點地圖",
            "NavigationControl.ZoomIn": "放大地圖",
            "NavigationControl.ZoomOut": "縮小地圖",
            "AttributionControl.ToggleAttribution": "地圖資料來源",
          },
        });
        mapRef.current = instance;
        instance.touchZoomRotate.disableRotation();
        instance.addControl(
          new M.NavigationControl({ showCompass: false }),
          "bottom-left",
        );

        markers.clear();
        for (const station of HK_COASTAL_STATIONS) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "hk-temp-pin";
          btn.dataset.stationId = station.id;
          btn.setAttribute("aria-pressed", String(station.id === selectedId));
          btn.innerHTML = `<span class="hk-temp-pin-dot" aria-hidden="true"></span><b>${station.name}</b><small>--°</small>`;
          btn.addEventListener("click", () => {
            setSelectedId(station.id);
            setWidgetCollapsed(false);
            instance.easeTo({
              center: [station.lng, station.lat],
              duration: 380,
            });
          });
          new M.Marker({ element: btn, anchor: "center" })
            .setLngLat([station.lng, station.lat])
            .addTo(instance);
          markers.set(station.id, btn);
        }

        instance.on("load", () => {
          if (!disposed) setMapReady(true);
        });
        if (instance.loaded()) setMapReady(true);
      } catch {
        if (!disposed) {
          setMapError("底圖暫時未能載入，仍可查看天文台實時天氣及潮汐。");
        }
      }
    }

    void initMap();
    return () => {
      disposed = true;
      abort.abort();
      markers.clear();
      catchMarkersRef.current.forEach((m) => m.remove());
      catchMarkersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark, shouldMountMap, isMobile]);

  // Sync coastal temperature labels & active state on map pins
  useEffect(() => {
    for (const reading of weather.stations) {
      const btn = stationMarkersRef.current.get(reading.station.id);
      if (!btn) continue;
      const active = reading.station.id === selectedId;
      btn.setAttribute("aria-pressed", String(active));
      const tempText =
        reading.temperature !== null ? `${reading.temperature}°` : "--°";
      btn.setAttribute(
        "aria-label",
        `${reading.station.name} 實時氣溫 ${tempText}`,
      );
      const small = btn.querySelector<HTMLElement>("small");
      if (small) small.textContent = tempText;
    }
  }, [weather.stations, selectedId, mapReady]);

  // Sync user's mapped catches onto map
  useEffect(() => {
    let cancelled = false;
    async function syncCatches() {
      catchMarkersRef.current.forEach((m) => m.remove());
      catchMarkersRef.current = [];
      const instance = mapRef.current;
      if (!instance || !showCatches || !mappedCatches.length) return;
      const M = await import("maplibre-gl");
      if (cancelled || mapRef.current !== instance) return;

      const byPoint = new Map<string, typeof mappedCatches>();
      for (const c of mappedCatches) {
        const key = catchMarkerKey(c)!;
        byPoint.set(key, [...(byPoint.get(key) || []), c]);
      }
      for (const group of byPoint.values()) {
        const latest = group[0];
        const fish = data.species.find((s) => s.id === latest.speciesId);
        const link = document.createElement("a");
        link.href = group.length === 1 ? `/catches/${latest.id}` : "/map";
        link.className = "hk-catch-dot";
        link.textContent = String(group.length);
        link.title = `${latest.location} · ${fish ? speciesName(fish) : "漁獲"}（${group.length} 筆）`;
        link.setAttribute("aria-label", link.title);
        const marker = new M.Marker({ element: link })
          .setLngLat([latest.longitude!, latest.latitude!])
          .addTo(instance);
        catchMarkersRef.current.push(marker);
      }
    }
    void syncCatches();
    return () => {
      cancelled = true;
    };
  }, [mappedCatches, showCatches, data.species, mapReady, isDark]);

  function selectCoastalStation(stationId: string) {
    setSelectedId(stationId);
    const target = HK_COASTAL_STATIONS.find((s) => s.id === stationId);
    if (target && mapRef.current) {
      mapRef.current.easeTo({
        center: [target.lng, target.lat],
        duration: 380,
      });
    }
  }

  async function handleLogin() {
    setLoginBusy(true);
    try {
      await login();
    } finally {
      setLoginBusy(false);
    }
  }

  const displayTemp =
    selectedReading.temperature ?? weather.temperature;
  const updateLabel = weatherLoading
    ? "載入天文台數據…"
    : weather.live
      ? `HKO ${formatWeatherUpdateTime(weather.updatedAt)}`
      : "天文台離線";

  return (
    <div className={`hk-dashboard${isMobile ? " is-mobile-home" : ""}`}>
      <header className="fl-topbar">
        <div className="fl-topbar-left">
          <button
            type="button"
            className="fl-burger-btn fl-mobile-only-burger"
            aria-label={menuOpen ? "關閉功能選單" : "開啟功能選單"}
            aria-expanded={menuOpen}
            aria-controls="hk-burger-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={18} strokeWidth={1.9} /> : <Menu size={18} strokeWidth={1.9} />}
          </button>
          <Link href="/" className="fl-brand" aria-label="Fishboard 香港水域首頁">
            <span className="fl-brand-mark">
              <Fish size={16} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span>
              <b>Fishboard</b>
              <small>HK WATERS</small>
            </span>
          </Link>
          <nav className="fl-desktop-nav" aria-label="主要導覽">
            {NAV_ITEMS.map(({ href, label }) => {
              const active = href === "/";
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={"fl-top-nav-link" + (active ? " is-active" : "")}
                >
                  <span>{label}</span>
                  {href === "/collection" && user && speciesCount > 0 && (
                    <small>{speciesCount}</small>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="fl-header-actions">
          <ThemeSwitch />
          {user ? (
            <button
              type="button"
              className="fl-primary fl-desktop-add"
              onClick={() => {
                setQuickLocation(undefined);
                setAdding(true);
              }}
            >
              <Plus size={15} strokeWidth={2.2} />
              新增漁獲
            </button>
          ) : (
            <button
              type="button"
              className="fl-primary fl-desktop-add"
              disabled={loginBusy || loading || !config?.firebase}
              onClick={() => void handleLogin()}
            >
              <LogIn size={15} strokeWidth={1.9} />
              {loginBusy ? "登入中…" : "Google 登入"}
            </button>
          )}
        </div>
      </header>

      {menuOpen && (
        <div
          className="fl-drawer-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="hk-burger-drawer"
        className="fl-sidebar fl-drawer"
        data-open={menuOpen ? "true" : "false"}
        aria-label="功能選單"
      >
        <div className="fl-drawer-head">
          <Link href="/" className="fl-brand" onClick={() => setMenuOpen(false)}>
            <span className="fl-brand-mark">
              <Fish size={16} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span>
              <b>Fishboard</b>
              <small>HK WATERS</small>
            </span>
          </Link>
          <button
            type="button"
            className="fl-drawer-close"
            aria-label="關閉選單"
            onClick={() => setMenuOpen(false)}
          >
            <X size={17} strokeWidth={1.9} />
          </button>
        </div>
        <p className="fl-sidebar-label">NAVIGATION</p>
        <nav aria-label="側欄主要導覽">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = href === "/";
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={"fl-nav-link" + (active ? " is-active" : "")}
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
                {href === "/collection" && user && speciesCount > 0 && (
                  <small>{speciesCount}</small>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="fl-drawer-actions">
          {user ? (
            <button
              type="button"
              className="fl-primary"
              onClick={() => {
                setMenuOpen(false);
                setQuickLocation(undefined);
                setAdding(true);
              }}
            >
              <Plus size={15} strokeWidth={2.2} />
              新增漁獲
            </button>
          ) : (
            <Link
              href="/login"
              className="fl-primary"
              onClick={() => setMenuOpen(false)}
            >
              <LogIn size={15} strokeWidth={1.9} />
              登入日誌
            </Link>
          )}
        </div>
        <div className="fl-sidebar-note">
          <b>{user ? user.displayName || "釣魚日誌會員" : "訪客瀏覽模式"}</b>
          <p>{user ? user.email || "私人日誌帳戶" : "登入後即可管理個人漁獲及像素圖鑑。"}</p>
          {user && (
            <div className="fl-sidebar-meta">
              <span><strong>{data.catches.length}</strong>漁獲</span>
              <span><strong>{speciesCount}</strong>魚種</span>
            </div>
          )}
        </div>
      </aside>

      {/* ================================================================
          DESKTOP VIEW: Clean Static HK Map + Compact Top-Right Weather Bento
          ================================================================ */}
      {!isMobile ? (
        <main className="hk-map-stage">
          <div ref={mapHost} className="hk-map" aria-label="香港沿岸氣溫與釣點地圖" />

          {mapError && (
            <div className="hk-map-error" role="status">
              {mapError}
            </div>
          )}

          {user && mappedCatches.length > 0 && (
            <div className="hk-map-topleft">
              <button
                type="button"
                className="hk-flow-toggle"
                aria-pressed={showCatches}
                onClick={() => setShowCatches((v) => !v)}
              >
                <MapPin size={13} />
                <span>我的漁獲 ({mappedCatches.length})</span>
              </button>
            </div>
          )}

          {/* Compact Top-Right HKO Weather & Tide Bento Widget */}
          <aside
            className={`hk-weather-corner${widgetCollapsed ? " is-collapsed" : ""}`}
            aria-label="香港天文台實時天氣及潮汐小卡"
          >
            <div className="hk-corner-head">
              <div className="hk-corner-source">
                <span className={`hk-live-dot${weather.live ? "" : " is-offline"}`} aria-hidden="true" />
                <span>{updateLabel}</span>
              </div>
              <button
                type="button"
                className="hk-corner-toggle"
                aria-label={widgetCollapsed ? "展開天氣小卡" : "收合天氣小卡"}
                onClick={() => setWidgetCollapsed((v) => !v)}
              >
                {widgetCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
            </div>

            <div className="hk-corner-summary">
              <div className="hk-corner-temp">
                <strong>{displayTemp !== null ? `${displayTemp}°` : "--°"}</strong>
                <div>
                  <b>{selectedStation.name}</b>
                  <small>{selectedStation.region}</small>
                </div>
              </div>
              <div className="hk-corner-pills">
                {weather.humidity !== null && (
                  <span title="相對濕度">
                    <Droplets size={11} aria-hidden="true" />
                    {weather.humidity}%
                  </span>
                )}
                {weather.uvIndex !== null && (
                  <span title="紫外線指數">
                    <Sun size={11} aria-hidden="true" />
                    UV {weather.uvIndex}
                  </span>
                )}
              </div>
            </div>

            {/* Active HKO Warnings or All-Clear */}
            {weather.warnings.length > 0 ? (
              <div className="hk-warning-strip is-alert" role="status">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>{weather.warnings.map((w) => w.name).join(" · ")}</span>
              </div>
            ) : (
              <div className="hk-warning-strip">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>現時無生效天氣警告</span>
              </div>
            )}

            {!widgetCollapsed && (
              <>
                {/* Compact Tide Sparkline */}
                <div className="hk-corner-tide">
                  <div className="hk-corner-tide-row">
                    <span>
                      潮汐 · <b>{selectedTide.tideMeters.toFixed(2)}m</b>
                    </span>
                    <span className="hk-phase-tag">{selectedTide.phase}</span>
                  </div>
                  <svg viewBox="0 0 300 58" aria-label="24 小時潮汐參考曲線">
                    <defs>
                      <linearGradient id="hk-mini-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--fl-cyan)" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="var(--fl-cyan)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={tideCurve.area} fill="url(#hk-mini-fill)" />
                    <path
                      d={tideCurve.line}
                      fill="none"
                      stroke="var(--fl-cyan)"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={tideCurve.now.x}
                      cy={tideCurve.now.y}
                      r="3.2"
                      fill="var(--fl-cyan)"
                    />
                  </svg>
                </div>

                {/* Coastal Station Quick Switcher */}
                <div className="hk-corner-stations" role="list" aria-label="切換沿海測站">
                  {weather.stations.map((item) => (
                    <button
                      key={item.station.id}
                      type="button"
                      className={item.station.id === selectedStation.id ? "is-active" : ""}
                      onClick={() => selectCoastalStation(item.station.id)}
                    >
                      <span>{item.station.name}</span>
                      <small>
                        {item.temperature !== null ? `${item.temperature}°` : "--"}
                      </small>
                    </button>
                  ))}
                </div>

                {weather.forecastDesc && (
                  <p className="hk-corner-forecast" title={weather.forecastDesc}>
                    {weather.forecastDesc}
                  </p>
                )}

                {user && (
                  <button
                    type="button"
                    className="hk-quick-log-btn"
                    onClick={() => {
                      setQuickLocation({
                        location: selectedStation.name,
                        latitude: selectedStation.lat,
                        longitude: selectedStation.lng,
                      });
                      setAdding(true);
                    }}
                  >
                    <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
                    於「{selectedStation.name}」快速記錄
                  </button>
                )}
              </>
            )}
          </aside>
        </main>
      ) : (
        /* ================================================================
           MOBILE VIEW: One-Thumb User-Friendly Vertical Weather & Tide Home
           ================================================================ */
        <main className="hk-mobile-home">
          {/* 1. Live HKO Weather Hero Card */}
          <section className="hk-m-hero" aria-label="香港天文台實時天氣">
            <div className="hk-m-hero-top">
              <span className="hk-corner-source">
                <span className={`hk-live-dot${weather.live ? "" : " is-offline"}`} aria-hidden="true" />
                <span>{updateLabel}</span>
              </span>
              <span className="hk-m-region-pill">{selectedStation.region}</span>
            </div>

            <div className="hk-m-hero-main">
              <div className="hk-m-temp-block">
                <h1>{displayTemp !== null ? `${displayTemp}°` : "--°"}</h1>
                <div>
                  <strong>{selectedStation.name}</strong>
                  <small>香港天文台實時氣溫</small>
                </div>
              </div>
              <div className="hk-m-metrics">
                <div>
                  <Droplets size={14} aria-hidden="true" />
                  <span>{weather.humidity !== null ? `${weather.humidity}%` : "--"}</span>
                  <small>濕度</small>
                </div>
                <div>
                  <Sun size={14} aria-hidden="true" />
                  <span>{weather.uvIndex !== null ? weather.uvIndex : "--"}</span>
                  <small>紫外線</small>
                </div>
                <div>
                  <Waves size={14} aria-hidden="true" />
                  <span>{selectedTide.tideMeters.toFixed(1)}m</span>
                  <small>{selectedTide.phase}</small>
                </div>
              </div>
            </div>

            {weather.warnings.length > 0 ? (
              <div className="hk-warning-strip is-alert" role="status">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>{weather.warnings.map((w) => w.name).join(" · ")}</span>
              </div>
            ) : (
              <div className="hk-warning-strip">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>現時無生效天氣警告，適合參考出釣</span>
              </div>
            )}

            {weather.forecastDesc && (
              <p className="hk-m-forecast">{weather.forecastDesc}</p>
            )}
          </section>

          {/* 2. Horizontal One-Thumb Coastal Station Strip */}
          <section className="hk-m-section" aria-label="沿海測站氣溫">
            <div className="hk-m-section-head">
              <h2>
                <Thermometer size={14} aria-hidden="true" />
                各區沿岸測站
              </h2>
              <small>左右滑動切換</small>
            </div>
            <div className="hk-m-station-strip">
              {weather.stations.map((item) => {
                const active = item.station.id === selectedStation.id;
                return (
                  <button
                    key={item.station.id}
                    type="button"
                    className={`hk-m-station-chip${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => selectCoastalStation(item.station.id)}
                  >
                    <span>{item.station.name}</span>
                    <strong>
                      {item.temperature !== null ? `${item.temperature}°` : "--°"}
                    </strong>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Selected Station Tide Curve + Quick Log CTA */}
          <section className="hk-m-card" aria-label="潮汐曲線與快速記錄">
            <div className="hk-corner-tide-row">
              <div>
                <span className="hk-m-card-eyebrow">24H TIDE · {selectedStation.name}</span>
                <strong className="hk-m-tide-val">
                  {selectedTide.tideMeters.toFixed(2)} m
                  <small>
                    高 {tideCurve.high.m.toFixed(1)}m · 低 {tideCurve.low.m.toFixed(1)}m
                  </small>
                </strong>
              </div>
              <span className="hk-phase-tag">{selectedTide.phase}</span>
            </div>
            <div className="hk-m-tide-svg">
              <svg viewBox="0 0 300 58" aria-hidden="true">
                <defs>
                  <linearGradient id="hk-mobile-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--fl-cyan)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--fl-cyan)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={tideCurve.area} fill="url(#hk-mobile-fill)" />
                <path
                  d={tideCurve.line}
                  fill="none"
                  stroke="var(--fl-cyan)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle
                  cx={tideCurve.now.x}
                  cy={tideCurve.now.y}
                  r="3.8"
                  fill="var(--fl-cyan)"
                />
              </svg>
            </div>
            {user ? (
              <button
                type="button"
                className="hk-m-primary-cta"
                onClick={() => {
                  setQuickLocation({
                    location: selectedStation.name,
                    latitude: selectedStation.lat,
                    longitude: selectedStation.lng,
                  });
                  setAdding(true);
                }}
              >
                <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                於「{selectedStation.name}」快速記錄漁獲
              </button>
            ) : (
              <button
                type="button"
                className="hk-m-primary-cta"
                disabled={loginBusy || loading || !config?.firebase}
                onClick={() => void handleLogin()}
              >
                <LogIn size={16} strokeWidth={2} aria-hidden="true" />
                {loginBusy ? "登入中…" : "Google 登入開始記錄漁獲"}
              </button>
            )}
          </section>

          {/* 4. Collapsible Clean Map Preview (doesn't hijack scroll) */}
          <section className="hk-m-card" aria-label="香港測站地圖預覽">
            <div className="hk-m-map-head">
              <button
                type="button"
                className="hk-m-map-toggle"
                aria-expanded={mobileMapOpen}
                onClick={() => setMobileMapOpen((v) => !v)}
              >
                <MapIcon size={15} aria-hidden="true" />
                <span>{mobileMapOpen ? "收起香港地圖" : "展開香港沿岸地圖"}</span>
                {mobileMapOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              <Link href="/map" className="hk-m-link">
                釣獲地圖 <ArrowUpRight size={13} />
              </Link>
            </div>
            {mobileMapOpen && (
              <div className="hk-m-map-wrap">
                <div ref={mapHost} className="hk-map" aria-label="香港沿岸氣溫地圖" />
                {mapError && <p className="hk-m-map-err">{mapError}</p>}
              </div>
            )}
          </section>

          {/* 5. Recent Catches Quick Glance */}
          {user && recentCatches.length > 0 && (
            <section className="hk-m-card" aria-label="最近漁獲">
              <div className="hk-m-section-head">
                <h2>最近漁獲</h2>
                <Link href="/journal" className="hk-m-link">
                  全部 ({data.catches.length}) <ArrowUpRight size={13} />
                </Link>
              </div>
              <div className="hk-m-recent-list">
                {recentCatches.map((item) => {
                  const sp = data.species.find((s) => s.id === item.speciesId);
                  return (
                    <Link
                      key={item.id}
                      href={`/catches/${item.id}`}
                      className="hk-m-recent-row"
                    >
                      <div>
                        <b>{sp ? speciesName(sp) : "未命名魚種"}</b>
                        <small>{item.location || "未填地點"}</small>
                      </div>
                      <span>{item.length ? `${item.length} cm` : "查看"}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Fixed Bottom Mobile Dock for One-Thumb Navigation */}
          <div className="fl-mobile-dock">
            {user && (
              <button
                type="button"
                className="fl-mobile-add"
                aria-label="新增漁獲"
                onClick={() => {
                  setQuickLocation(undefined);
                  setAdding(true);
                }}
              >
                <Plus size={22} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <nav className="fl-mobile-nav" aria-label="手機主要導覽">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = href === "/";
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className={"fl-nav-link" + (active ? " is-active" : "")}
                  >
                    {active && <span className="fl-nav-indicator" aria-hidden="true" />}
                    <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </main>
      )}

      {adding && (
        <AddCatch
          initialLocation={quickLocation}
          onClose={() => {
            setAdding(false);
            setQuickLocation(undefined);
          }}
        />
      )}
    </div>
  );
}
