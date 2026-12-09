"use client";
import { useLoading } from "./loading-dialog";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as JournalMap, StyleSpecification } from "maplibre-gl";
import { useTheme } from "next-themes";
import { journalMapStyle } from "@/lib/map-style";
import { useFishLog } from "./provider";
import { CatchRows } from "./catch-log";
import { RetroCard, TypeBadge } from "./hgss-ui";
import { sortCatches, catchMarkerKey, speciesName } from "@/lib/fish-log";
import { HK_WATER_STATIONS, evaluateStationCurrent } from "@/lib/hk-currents";
import { X, MapPin, Waves } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";

function nearestTideStatus(lat?: number, lng?: number) {
  const target =
    lat !== undefined && lng !== undefined
      ? [...HK_WATER_STATIONS].sort(
          (a, b) =>
            Math.hypot(a.lat - lat, a.lng - lng) -
            Math.hypot(b.lat - lat, b.lng - lng),
        )[0]
      : HK_WATER_STATIONS[0];
  return evaluateStationCurrent(target, Date.now());
}

export default function CatchMap() {
  const { data } = useFishLog();
  const { resolvedTheme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<JournalMap | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [fetching, setFetching] = useState(true);
  useLoading(fetching, "展開城都釣點地圖…", 0);

  const routes = useMemo(() => {
    const records = data.catches.filter((c) => catchMarkerKey(c) !== null);
    const byKey = new Map<
      string,
      {
        key: string;
        location: string;
        latitude: number;
        longitude: number;
        count: number;
      }
    >();
    for (const c of records) {
      const key = catchMarkerKey(c)!;
      const existing = byKey.get(key);
      if (existing) existing.count += 1;
      else
        byKey.set(key, {
          key,
          location: c.location,
          latitude: c.latitude!,
          longitude: c.longitude!,
          count: 1,
        });
    }
    return [...byKey.values()].map((item, index) => ({
      ...item,
      routeCode: `ROUTE ${String(index + 1).padStart(2, "0")}`,
    }));
  }, [data.catches]);

  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    async function initialize() {
      try {
        setFetching(true);
        setError("");
        const [M, response] = await Promise.all([
          import("maplibre-gl"),
          fetch("https://tiles.openfreemap.org/styles/positron", {
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
          }),
        ]);
        if (!response.ok) throw Error("Map unavailable");
        const style = (await response.json()) as StyleSpecification;
        if (disposed || !host.current) return;
        M.setWorkerUrl(
          new URL(
            "maplibre-gl/dist/maplibre-gl-worker.mjs",
            import.meta.url,
          ).toString(),
        );
        const instance = new M.Map({
          container: host.current,
          style: journalMapStyle(style, resolvedTheme === "dark"),
          center: [114.195, 22.305],
          zoom: 11,
          scrollZoom: false,
          locale: {
            "Map.Title": "城都釣點地圖",
            "NavigationControl.ZoomIn": "放大地圖",
            "NavigationControl.ZoomOut": "縮小地圖",
            "AttributionControl.ToggleAttribution": "地圖資料來源",
          },
          dragRotate: false,
        });
        map.current = instance;
        instance.touchZoomRotate.disableRotation();
        instance.addControl(
          new M.NavigationControl({ showCompass: false }),
          "top-right",
        );
        const records = data.catches.filter((c) => catchMarkerKey(c) !== null);
        const points = new Map<string, typeof records>();
        for (const record of records) {
          const key = catchMarkerKey(record)!;
          points.set(key, [...(points.get(key) || []), record]);
        }
        for (const group of points.values()) {
          const c = group[0];
          const button = document.createElement("button");
          button.type = "button";
          button.className = "fl-map-marker";
          button.textContent = String(group.length);
          button.setAttribute(
            "aria-label",
            `${c.location} · ${group.length} 筆漁獲`,
          );
          button.title = `${c.location} · ${group.length} 筆漁獲`;
          button.dataset.markerKey = catchMarkerKey(c)!;
          button.setAttribute("aria-pressed", "false");
          button.addEventListener("click", () => {
            setSelected(catchMarkerKey(c)!);
            instance.panTo([c.longitude!, c.latitude!]);
          });
          new M.Marker({ element: button })
            .setLngLat([c.longitude!, c.latitude!])
            .addTo(instance);
        }
        if (records.length) {
          const bounds = new M.LngLatBounds();
          records.forEach((c) => bounds.extend([c.longitude!, c.latitude!]));
          instance.fitBounds(bounds, { padding: 35, maxZoom: 13, duration: 0 });
        }
      } catch {
        if (!disposed) setError("地圖底圖暫時未能載入；釣點路線紀錄仍可在右側查看。");
      } finally {
        if (!disposed) setFetching(false);
      }
    }
    void initialize();
    return () => {
      disposed = true;
      abort.abort();
      map.current?.remove();
      map.current = null;
    };
  }, [data.catches, resolvedTheme]);

  const records = sortCatches(
    data.catches.filter((c) => !selected || catchMarkerKey(c) === selected),
  );
  const selectedRoute = routes.find((r) => r.key === selected);
  const selectedLocation = selectedRoute?.location || (selected ? records[0]?.location : undefined);

  const spotSummary = useMemo(() => {
    const bestLength = records.reduce(
      (max, c) => Math.max(max, c.length ?? 0),
      0,
    );
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.speciesId, (counts.get(r.speciesId) || 0) + 1);
    }
    const topSpeciesId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const topFish = data.species.find((s) => s.id === topSpeciesId);
    const tide = nearestTideStatus(
      selectedRoute?.latitude,
      selectedRoute?.longitude,
    );
    return {
      bestLength,
      topSpeciesName: topFish ? speciesName(topFish) : "—",
      tide,
    };
  }, [records, data.species, selectedRoute]);

  useEffect(() => {
    host.current
      ?.querySelectorAll<HTMLButtonElement>(".fl-map-marker")
      .forEach((button) => {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.markerKey === selected),
        );
      });
  }, [selected, fetching]);

  return (
    <>
      <div className="fl-page-heading">
        <span className="fl-eyebrow">TOWN MAP // JOHTO ROUTES</span>
        <h1>
          城都釣點地圖<span className="fl-heading-count">{routes.length}</span>
        </h1>
        <p>點選路線標籤或地圖標記，即時查看該香港釣點嘅潮汐狀態與常出魚種。</p>
      </div>
      {error && <p className="fl-error">{error}</p>}

      {routes.length > 0 && (
        <div className="hgss-route-chips" role="group" aria-label="快捷切換釣點路線">
          <button
            type="button"
            className={`hgss-route-chip${!selected ? " is-active" : ""}`}
            onClick={() => setSelected("")}
          >
            <span>ALL · 全部路線</span>
          </button>
          {routes.map((route) => (
            <button
              key={route.key}
              type="button"
              className={`hgss-route-chip${selected === route.key ? " is-active" : ""}`}
              onClick={() => {
                setSelected(route.key);
                map.current?.panTo([route.longitude, route.latitude]);
              }}
            >
              <small>{route.routeCode}</small>
              <span>{route.location}</span>
              <small>({route.count})</small>
            </button>
          ))}
        </div>
      )}

      <div className="fl-map-split">
        <div className="fl-map-panel">
          <div ref={host} className="fl-map" aria-label="釣獲地點地圖" />
          <p className="fl-map-note">
            <MapPin size={14} aria-hidden="true" />
            點擊金色標記或上方 ROUTE 按鈕，即可篩選對應釣點嘅漁獲圖鑑！
          </p>
        </div>

        <aside className="fl-map-sidebar" aria-label="釣點路線統計與紀錄">
          <div className="fl-section-header fl-map-results">
            <div>
              {selectedRoute && (
                <TypeBadge tone="gold" className="mb-1">
                  {selectedRoute.routeCode}
                </TypeBadge>
              )}
              <h2>
                {selectedLocation
                  ? selectedRoute
                    ? `${selectedRoute.routeCode} · ${selectedLocation}`
                    : selectedLocation
                  : "全部釣點路線"}
              </h2>
              <span className="fl-result-count" aria-live="polite">
                {records.length} 筆冒險紀錄
              </span>
            </div>
            {selected && (
              <button
                type="button"
                className="fl-clear-filter"
                onClick={() => setSelected("")}
              >
                <X size={14} /> 顯示全部
              </button>
            )}
          </div>

          <RetroCard variant="ocean" className="mb-3 !p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Waves size={14} aria-hidden="true" />
                鄰近水道 · {spotSummary.tide.station.name}
              </span>
              <TypeBadge tone="water">
                {spotSummary.tide.phase} {spotSummary.tide.tideMeters.toFixed(1)}m
              </TypeBadge>
            </div>
          </RetroCard>

          {records.length > 0 && (
            <dl className="fl-spot-stats">
              <div>
                <dt>常出魚種</dt>
                <dd>{spotSummary.topSpeciesName}</dd>
              </div>
              <div>
                <dt>最長 PB</dt>
                <dd>
                  {spotSummary.bestLength ? `${spotSummary.bestLength} cm` : "—"}
                </dd>
              </div>
            </dl>
          )}

          <div className="fl-map-list-scroll">
            <CatchRows catches={records} species={data.species} view="compact" />
            {!records.length && (
              <div className="fl-empty">
                暫時未有標記座標嘅釣點。下次「收竿紀錄」揀選地點座標，就會自動登錄成城都路線！
              </div>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
