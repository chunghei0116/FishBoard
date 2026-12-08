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
  Navigation,
  Pause,
  Play,
  LogIn,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useFishLog } from "./provider";
import { ThemeSwitch } from "./theme";
import { journalMapStyle } from "@/lib/map-style";
import { catchMarkerKey, speciesName } from "@/lib/fish-log";
import {
  HK_WATER_STATIONS,
  evaluateAllStations,
  formatHKTime,
  sampleCurrentVector,
  type StationCurrent,
} from "@/lib/hk-currents";
import "maplibre-gl/dist/maplibre-gl.css";

const AddCatch = dynamic(() => import("./add-catch"), { ssr: false });

const NAV_ITEMS = [
  { href: "/", label: "香港水域", Icon: Waves },
  { href: "/journal", label: "漁獲日誌", Icon: NotebookPen },
  { href: "/collection", label: "魚種圖鑑", Icon: BookOpen },
  { href: "/map", label: "釣獲地點", Icon: MapPin },
  { href: "/settings", label: "設定與裝備", Icon: Settings },
];

const HK_CENTER: [number, number] = [114.165, 22.305];
const HK_BOUNDS: [[number, number], [number, number]] = [
  [113.75, 22.05],
  [114.55, 22.62],
];

type Particle = {
  lng: number;
  lat: number;
  prevX: number | null;
  prevY: number | null;
  age: number;
  maxAge: number;
};

function spawnParticle(): Particle {
  return {
    lng: 113.87 + Math.random() * 0.54,
    lat: 22.14 + Math.random() * 0.37,
    prevX: null,
    prevY: null,
    age: Math.floor(Math.random() * 40),
    maxAge: 65 + Math.floor(Math.random() * 55),
  };
}

export default function HKWatersDashboard() {
  const { user, data, login, config, loading } = useFishLog();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const mapHost = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const stationMarkersRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const catchMarkersRef = useRef<Marker[]>([]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState(HK_WATER_STATIONS[0].id);
  const [offsetHours, setOffsetHours] = useState<0 | 3 | 6>(0);
  const [flowRunning, setFlowRunning] = useState(true);
  const [showCatches, setShowCatches] = useState(true);
  const [cardCollapsed, setCardCollapsed] = useState(false);
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loginBusy, setLoginBusy] = useState(false);

  // Refresh clock every 60 seconds
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const targetMs = nowMs + offsetHours * 3_600_000;
  const snapshots = useMemo(() => evaluateAllStations(targetMs), [targetMs]);
  const snapshotsRef = useRef<StationCurrent[]>(snapshots);
  useEffect(() => {
    snapshotsRef.current = snapshots;
  }, [snapshots]);

  const selected =
    snapshots.find((s) => s.station.id === selectedId) ?? snapshots[0];

  const mappedCatches = useMemo(() => {
    if (!user) return [];
    return data.catches.filter((c) => catchMarkerKey(c) !== null);
  }, [user, data.catches]);

  const speciesCount = useMemo(
    () => new Set(data.catches.map((c) => c.speciesId)).size,
    [data.catches],
  );

  // Close drawer with Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Initialize MapLibre GL map
  useEffect(() => {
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
          zoom: 10.6,
          minZoom: 9.4,
          maxZoom: 14.5,
          maxBounds: HK_BOUNDS,
          dragRotate: false,
          locale: {
            "Map.Title": "香港水域實時水流地圖",
            "NavigationControl.ZoomIn": "放大地圖",
            "NavigationControl.ZoomOut": "縮小地圖",
            "AttributionControl.ToggleAttribution": "地圖資料來源",
          },
        });
        mapRef.current = instance;
        instance.touchZoomRotate.disableRotation();
        instance.addControl(
          new M.NavigationControl({ showCompass: false }),
          "top-left",
        );

        markers.clear();
        for (const item of snapshotsRef.current) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "hk-station-pin";
          btn.dataset.stationId = item.station.id;
          btn.setAttribute("aria-pressed", String(item.station.id === selectedId));
          btn.setAttribute(
            "aria-label",
            `${item.station.name} · ${item.speedKnots.toFixed(1)} 節 ${item.compassLabel}`,
          );
          btn.innerHTML = `<span class="hk-pin-arrow" aria-hidden="true">↑</span><span class="hk-pin-meta"><b>${item.station.name}</b><small>${item.speedKnots.toFixed(1)} kt</small></span>`;
          btn.addEventListener("click", () => {
            setSelectedId(item.station.id);
            setCardCollapsed(false);
            instance.easeTo({
              center: [item.station.lng, item.station.lat],
              duration: 420,
            });
          });
          new M.Marker({ element: btn, anchor: "center" })
            .setLngLat([item.station.lng, item.station.lat])
            .addTo(instance);
          markers.set(item.station.id, btn);
        }

        instance.on("load", () => {
          if (!disposed) setMapReady(true);
        });
        if (instance.loaded()) setMapReady(true);
      } catch {
        if (!disposed) {
          setMapError("底圖暫時未能載入，仍可於下方面板瀏覽各水道實時水流推算。");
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
    // Re-init map cleanly on theme switch so MapLibre style updates reliably
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);

  // Update station pin visual bearings, speeds, and active state when data or selection changes
  useEffect(() => {
    for (const item of snapshots) {
      const btn = stationMarkersRef.current.get(item.station.id);
      if (!btn) continue;
      btn.setAttribute("aria-pressed", String(item.station.id === selectedId));
      btn.setAttribute(
        "aria-label",
        `${item.station.name} · ${item.speedKnots.toFixed(1)} 節 ${item.compassLabel}`,
      );
      const arrow = btn.querySelector<HTMLElement>(".hk-pin-arrow");
      const small = btn.querySelector<HTMLElement>(".hk-pin-meta small");
      if (arrow) arrow.style.transform = `rotate(${item.bearingDeg}deg)`;
      if (small) small.textContent = `${item.speedKnots.toFixed(1)} kt`;
    }
  }, [snapshots, selectedId, mapReady]);

  // Sync user catch pins on the map when logged in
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

  // Real-time canvas water current streamline particle layer synchronized to MapLibre projection
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = mapHost.current;
    const instance = mapRef.current;
    if (!canvas || !host || !instance || !mapReady) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const particles: Particle[] = Array.from({ length: 180 }, spawnParticle);
    let rafId = 0;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
    };

    const resetTrails = () => {
      for (const p of particles) {
        p.prevX = null;
        p.prevY = null;
      }
      ctx.clearRect(0, 0, host.clientWidth, host.clientHeight);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(host);
    instance.on("move", resetTrails);
    instance.on("zoom", resetTrails);

    const drawStaticVectors = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const stroke = isDark ? "rgba(123, 192, 214, 0.55)" : "rgba(43, 124, 150, 0.45)";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      for (const item of snapshotsRef.current) {
        const pt = instance.project([item.station.lng, item.station.lat]);
        const rad = (item.bearingDeg * Math.PI) / 180;
        const len = 14 + item.speedKnots * 12;
        const dx = Math.sin(rad) * len;
        const dy = -Math.cos(rad) * len;
        ctx.beginPath();
        ctx.moveTo(pt.x - dx * 0.5, pt.y - dy * 0.5);
        ctx.lineTo(pt.x + dx * 0.5, pt.y + dy * 0.5);
        ctx.stroke();
      }
    };

    if (reducedMotion || !flowRunning) {
      drawStaticVectors();
      return () => {
        ro.disconnect();
        instance.off("move", resetTrails);
        instance.off("zoom", resetTrails);
      };
    }

    const tick = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w && h && !document.hidden) {
        // Gentle trail fade using destination-out so underlying MapLibre tiles stay crystal clear
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";

        ctx.lineWidth = 1.35;
        ctx.lineCap = "round";

        for (let i = 0; i < particles.length; i++) {
          let p = particles[i];
          const vec = sampleCurrentVector(p.lng, p.lat, snapshotsRef.current);
          // Scale knots into subtle geographic drift per frame
          p.lng += vec.u * 0.00052;
          p.lat += vec.v * 0.00046;
          p.age += 1;

          const pt = instance.project([p.lng, p.lat]);
          if (p.prevX !== null && p.prevY !== null) {
            const alpha = Math.min(0.7, 0.18 + vec.speedKnots * 0.25);
            ctx.strokeStyle = isDark
              ? `rgba(123, 192, 214, ${alpha.toFixed(2)})`
              : `rgba(43, 124, 150, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.moveTo(p.prevX, p.prevY);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
          }

          if (
            p.age >= p.maxAge ||
            pt.x < -20 ||
            pt.x > w + 20 ||
            pt.y < -20 ||
            pt.y > h + 20
          ) {
            p = spawnParticle();
            particles[i] = p;
          } else {
            p.prevX = pt.x;
            p.prevY = pt.y;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      instance.off("move", resetTrails);
      instance.off("zoom", resetTrails);
    };
  }, [mapReady, flowRunning, isDark, snapshots]);

  async function handleLogin() {
    setLoginBusy(true);
    try {
      await login();
    } finally {
      setLoginBusy(false);
    }
  }

  return (
    <div className="hk-dashboard">
      {/* Minimal Dashboard Top Bar with Left Burger Menu */}
      <header className="fl-topbar">
        <div className="fl-topbar-left">
          <button
            type="button"
            className="fl-burger-btn"
            aria-label={menuOpen ? "關閉功能選單" : "開啟功能選單"}
            aria-expanded={menuOpen}
            aria-controls="hk-burger-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={18} strokeWidth={1.9} /> : <Menu size={18} strokeWidth={1.9} />}
          </button>
          <Link href="/" className="fl-brand" aria-label="Fishboard 香港水域首頁">
            <span className="fl-brand-mark">
              <Fish size={17} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span>
              <b>Fishboard</b>
              <small>香港水域實況</small>
            </span>
          </Link>
        </div>
        <div className="fl-header-actions">
          <ThemeSwitch />
          {user ? (
            <button
              type="button"
              className="fl-primary fl-desktop-add"
              onClick={() => setAdding(true)}
            >
              <Plus size={15} strokeWidth={2} />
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

      {/* Left Slide-Over Burger Menu Drawer */}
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
              <Fish size={17} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span>
              <b>Fishboard</b>
              <small>釣魚日和</small>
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
        <p className="fl-sidebar-label">功能導覽</p>
        <nav aria-label="主要導覽">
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
                {href === "/collection" && user && <small>{speciesCount}</small>}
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
                setAdding(true);
              }}
            >
              <Plus size={15} strokeWidth={2} />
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
              <span>
                <strong>{data.catches.length}</strong>漁獲
              </span>
              <span>
                <strong>{speciesCount}</strong>魚種
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Hong Kong Waters Real-Time Current Map Stage */}
      <main className="hk-map-stage">
        <div ref={mapHost} className="hk-map" aria-label="香港實時水流動向地圖" />
        <canvas ref={canvasRef} className="hk-current-canvas" aria-hidden="true" />

        {mapError && (
          <div className="hk-map-error" role="status">
            {mapError}
          </div>
        )}

        {/* Floating Bottom-Left Time & Flow Controls */}
        <div className="hk-dock-bar" role="region" aria-label="水流時間及顯示控制">
          <div className="hk-clock">
            <span className="hk-live-dot" aria-hidden="true" />
            <strong>{formatHKTime(targetMs)}</strong>
            <small>HKT</small>
          </div>
          <div className="hk-offset-group" role="group" aria-label="預報時間切換">
            {([0, 3, 6] as const).map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={offsetHours === h}
                onClick={() => setOffsetHours(h)}
              >
                {h === 0 ? "實時" : `+${h}h`}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="hk-flow-toggle"
            aria-pressed={flowRunning}
            onClick={() => setFlowRunning((v) => !v)}
          >
            {flowRunning ? <Pause size={13} /> : <Play size={13} />}
            <span>{flowRunning ? "水流動態" : "已暫停"}</span>
          </button>
          {user && mappedCatches.length > 0 && (
            <button
              type="button"
              className="hk-flow-toggle"
              aria-pressed={showCatches}
              onClick={() => setShowCatches((v) => !v)}
            >
              <MapPin size={13} />
              <span>漁獲 ({mappedCatches.length})</span>
            </button>
          )}
        </div>

        {/* Selected Waterway Detail Panel */}
        <section
          className={`hk-station-card${cardCollapsed ? " is-collapsed" : ""}`}
          aria-label="香港水域水流動向詳情"
        >
          <div className="hk-station-head">
            <div>
              <span className="hk-station-channel">{selected.station.channel}</span>
              <h1>{selected.station.name}</h1>
            </div>
            <div className="hk-station-head-right">
              <span className="hk-phase-tag">{selected.phase}</span>
              <button
                type="button"
                className="hk-collapse-btn"
                aria-label={cardCollapsed ? "展開水域面板" : "收合水域面板"}
                onClick={() => setCardCollapsed((v) => !v)}
              >
                {cardCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
          </div>

          {!cardCollapsed && (
            <>
              <dl className="hk-metrics-grid">
                <div>
                  <dt>流速</dt>
                  <dd>
                    <strong>{selected.speedKnots.toFixed(2)}</strong>
                    <small>節 (kt)</small>
                  </dd>
                </div>
                <div>
                  <dt>流向</dt>
                  <dd>
                    <Navigation
                      size={13}
                      style={{ transform: `rotate(${selected.bearingDeg}deg)` }}
                      aria-hidden="true"
                    />
                    <strong>{selected.compassLabel}</strong>
                    <small>{selected.bearingDeg}°</small>
                  </dd>
                </div>
                <div>
                  <dt>推算潮高</dt>
                  <dd>
                    <strong>{selected.tideMeters.toFixed(2)}</strong>
                    <small>m CD</small>
                  </dd>
                </div>
                <div>
                  <dt>水況參考</dt>
                  <dd>
                    <strong>{selected.conditionLabel}</strong>
                  </dd>
                </div>
              </dl>

              <div className="hk-station-chips" role="list" aria-label="快速切換香港水域">
                {snapshots.map((item) => (
                  <button
                    key={item.station.id}
                    type="button"
                    className={item.station.id === selected.station.id ? "is-active" : ""}
                    onClick={() => {
                      setSelectedId(item.station.id);
                      mapRef.current?.easeTo({
                        center: [item.station.lng, item.station.lat],
                        duration: 420,
                      });
                    }}
                  >
                    <span>{item.station.name}</span>
                    <small>{item.speedKnots.toFixed(1)}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {adding && <AddCatch onClose={() => setAdding(false)} />}
    </div>
  );
}
