"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { summarizeSpecies } from "@/lib/fish-log";
import { useFishLog } from "./provider";
import CatchLog from "./catch-log";

type WeatherStationItem = {
  station: { id: string; name: string };
  temperature: number | null;
};

type MinimalWeather = {
  temperature: number | null;
  humidity: number | null;
  warnings: Array<{ name: string }>;
  stations: WeatherStationItem[];
};

export default function Home({ className = "" }: { className?: string }) {
  const { data, loading } = useFishLog();
  const species = summarizeSpecies(data.species, data.catches);
  const [weather, setWeather] = useState<MinimalWeather | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string>("");
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetch("/api/weather")
      .then((res) => (res.ok ? (res.json() as Promise<MinimalWeather>) : null))
      .then((payload) => {
        if (!active || !payload?.stations?.length) return;
        setWeather(payload);
        setSelectedStationId((prev) => prev || payload.stations[0].station.id);
      })
      .catch(() => {
        /* Silent fallback when weather is unavailable */
      });
    return () => {
      active = false;
    };
  }, []);

  const currentStation =
    weather?.stations.find((s) => s.station.id === selectedStationId) ??
    weather?.stations[0];
  const displayTemp = currentStation?.temperature ?? weather?.temperature ?? null;
  const conditionText = weather?.warnings?.[0]?.name
    ? weather.warnings[0].name
    : weather?.humidity !== null && weather?.humidity !== undefined
      ? `濕度 ${weather.humidity}%`
      : "實時海況";

  return (
    <div className={`fl-home ${className}`.trim()}>
      <div className="fl-home-masthead-bezel">
        <header className="fl-home-header">
          <div className="fl-home-masthead-art" aria-hidden="true">
            <Image
              src="/images/editorial/coastal-waterline.jpg"
              alt=""
              width={1400}
              height={788}
              unoptimized
            />
            <div className="fl-home-masthead-veil" />
          </div>

          <div className="fl-home-masthead-content">
            <div className="fl-home-title-group">
              <span className="fl-home-eyebrow">香港沿岸個人釣魚誌</span>
              <h1 id="home-title">釣魚日誌</h1>
            </div>

            {currentStation && displayTemp !== null && (
              <button
                type="button"
                className={`fl-weather-pill${pickerOpen ? " is-open" : ""}`}
                aria-expanded={pickerOpen}
                aria-label="切換香港沿岸氣溫測站"
                onClick={() => setPickerOpen((v) => !v)}
              >
                <span className="fl-weather-station">
                  <small>{currentStation.station.name}</small>
                  <ChevronDown size={12} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="fl-weather-reading fl-tabular">
                  {displayTemp}°C · {conditionText}
                </span>
              </button>
            )}
          </div>
        </header>
      </div>

      {pickerOpen && weather?.stations && (
        <div className="fl-station-picker" role="region" aria-label="切換香港沿岸測站">
          {weather.stations.map((item) => {
            const active = item.station.id === currentStation?.station.id;
            return (
              <button
                key={item.station.id}
                type="button"
                className={active ? "is-active" : ""}
                onClick={() => {
                  setSelectedStationId(item.station.id);
                  setPickerOpen(false);
                }}
              >
                {item.station.name}{" "}
                {item.temperature !== null ? `${item.temperature}°` : "--°"}
              </button>
            );
          })}
        </div>
      )}

      <div className="fh-archive" aria-busy={loading}>
        {loading ? (
          <section id="catch-log" role="status" className="fh-loading">
            <div className="fl-skeleton-stack" aria-hidden="true">
              <div className="fl-skeleton-row" />
              <div className="fl-skeleton-row" />
              <div className="fl-skeleton-row" />
            </div>
            <span className="fh-loading-label">讀取你的漁獲紀錄…</span>
          </section>
        ) : (
          <CatchLog
            catches={data.catches}
            species={data.species}
            speciesCount={species.length}
          />
        )}
      </div>
    </div>
  );
}
