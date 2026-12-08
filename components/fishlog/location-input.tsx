"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MapPin, LoaderCircle, Check, Compass } from "lucide-react";
import type { Place } from "@/lib/place-search";

const QUICK_HK_STATIONS = [
  { id: "lei-yue-mun", name: "鯉魚門", channel: "維多利亞港東口", lng: 114.236, lat: 22.287 },
  { id: "kap-shui-mun", name: "汲水門", channel: "馬灣海峽", lng: 114.057, lat: 22.345 },
  { id: "tung-lung", name: "東龍洲", channel: "藍塘海峽", lng: 114.285, lat: 22.256 },
  { id: "sai-kung", name: "牛尾海", channel: "西貢內海", lng: 114.305, lat: 22.362 },
  { id: "tolo-channel", name: "赤門海峽", channel: "吐露港", lng: 114.268, lat: 22.463 },
  { id: "east-lamma", name: "東博寮海峽", channel: "港島南區", lng: 114.132, lat: 22.212 },
] as const;

type InitialLocation = {
  location: string;
  latitude?: number;
  longitude?: number;
};

export function LocationInput({ initial }: { initial?: InitialLocation } = {}) {
  const id = useId();
  const [value, setValue] = useState(initial?.location || "");
  const [selected, setSelected] = useState<Place | null>(() =>
    initial?.latitude !== undefined && initial.longitude !== undefined
      ? {
          id: "stored",
          name: initial.location,
          englishName: "",
          address: "",
          district: "",
          latitude: initial.latitude,
          longitude: initial.longitude,
        }
      : null,
  );
  const [result, setResult] = useState<{
    query: string;
    places: Place[];
    error?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const press = useRef<{
    id: string;
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const suppressClick = useRef(false);
  const q = value.trim().replace(/\s+/g, " ");
  const places = result?.query === q ? result.places : [];
  const open = focused && !selected && !composing && q.length >= 2;

  useEffect(() => {
    function outside(event: Event) {
      if (
        event.target instanceof Node &&
        !field.current?.contains(event.target)
      ) {
        setFocused(false);
        setLoading(false);
        setActive(-1);
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);

  useEffect(() => {
    if (selected || composing || !focused || q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const body = (await response.json()) as {
          error?: string;
          places?: Place[];
        };
        if (!response.ok)
          throw new Error(body.error || "暫時未能搜尋，可直接輸入地點。");
        if (!Array.isArray(body.places))
          throw new Error("暫時未能搜尋，可直接輸入地點。");
        if (!controller.signal.aborted)
          setResult({ query: q, places: body.places });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            query: q,
            places: [],
            error:
              error instanceof Error
                ? error.message
                : "暫時未能搜尋，可直接輸入地點。",
          });
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, selected, composing, focused]);

  function choose(place: Place, restoreFocus = true) {
    setSelected(place);
    setValue(place.name);
    setResult(null);
    setLoading(false);
    setActive(-1);
    if (restoreFocus) input.current?.focus();
  }

  return (
    <div ref={field} className="fl-wide fl-location-field">
      <label htmlFor={id}>地點</label>
      <div className="fl-location-control">
        <MapPin size={16} aria-hidden="true" />
        <input
          ref={input}
          id={id}
          name="location"
          required
          maxLength={160}
          value={value}
          placeholder="輸入地點，例如 長沙灣"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && places.length > 0}
          aria-controls={open && places.length ? `${id}-list` : undefined}
          aria-activedescendant={
            open && active >= 0 && places[active]
              ? `${id}-${active}`
              : undefined
          }
          onFocus={() => setFocused(true)}
          onCompositionStart={() => {
            setComposing(true);
            setLoading(false);
          }}
          onCompositionEnd={() => setComposing(false)}
          onChange={(event) => {
            setValue(event.target.value);
            setSelected(null);
            setResult(null);
            setActive(-1);
            setLoading(false);
            setFocused(true);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || composing) return;
            if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setFocused(false);
              setLoading(false);
            }
            if (
              open &&
              places.length &&
              (event.key === "ArrowDown" || event.key === "ArrowUp")
            ) {
              event.preventDefault();
              setActive((n) =>
                event.key === "ArrowDown"
                  ? (n + 1) % places.length
                  : n <= 0
                    ? places.length - 1
                    : n - 1,
              );
            }
            if (
              event.key === "Enter" &&
              open &&
              active >= 0 &&
              places[active]
            ) {
              event.preventDefault();
              choose(places[active]);
            }
          }}
        />
        {selected && (
          <Check
            size={16}
            className="fl-location-check"
            aria-label="已選取地點"
          />
        )}
      </div>
      <input type="hidden" name="latitude" value={selected?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={selected?.longitude ?? ""} />

      {!open && (
        <div className="fl-station-quickpicks" role="group" aria-label="香港水域快捷座標">
          <span className="fl-quickpick-label">
            <Compass size={11} aria-hidden="true" />
            快捷水域
          </span>
          {QUICK_HK_STATIONS.map((station) => {
            const isActive =
              selected?.latitude === station.lat &&
              selected?.longitude === station.lng;
            return (
              <button
                key={station.id}
                type="button"
                className={`fl-quickpick-chip${isActive ? " is-active" : ""}`}
                onClick={() =>
                  choose(
                    {
                      id: `station-${station.id}`,
                      name: station.name,
                      englishName: station.channel,
                      address: station.channel,
                      district: "香港水域",
                      latitude: station.lat,
                      longitude: station.lng,
                    },
                    false,
                  )
                }
              >
                {station.name}
              </button>
            );
          })}
        </div>
      )}

      {open && (
        <div className="fl-place-panel">
          {places.length > 0 && (
            <ul id={`${id}-list`} role="listbox" aria-label="地點建議">
              {places.map((place, index) => (
                <li key={place.id} role="presentation">
                  <button
                    id={`${id}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={active === index}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      press.current = {
                        id: place.id,
                        pointerId: event.pointerId,
                        x: event.clientX,
                        y: event.clientY,
                      };
                      suppressClick.current = false;
                      if (event.pointerType === "mouse") event.preventDefault();
                    }}
                    onPointerMove={(event) => {
                      const start = press.current;
                      if (
                        start &&
                        Math.hypot(
                          event.clientX - start.x,
                          event.clientY - start.y,
                        ) > 8
                      ) {
                        press.current = null;
                        suppressClick.current = true;
                      }
                    }}
                    onPointerCancel={() => {
                      press.current = null;
                      suppressClick.current = true;
                    }}
                    onPointerUp={(event) => {
                      const start = press.current;
                      press.current = null;
                      if (
                        !start ||
                        start.id !== place.id ||
                        start.pointerId !== event.pointerId ||
                        Math.hypot(
                          event.clientX - start.x,
                          event.clientY - start.y,
                        ) > 8
                      )
                        return;
                      event.preventDefault();
                      event.stopPropagation();
                      suppressClick.current = true;
                      choose(place, false);
                    }}
                    onClick={(event) => {
                      if (event.detail === 0 || !suppressClick.current)
                        choose(place);
                    }}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    <span>
                      <b>{place.name}</b>
                      <small>
                        {[place.district, place.address]
                          .filter(Boolean)
                          .join(" · ") || place.englishName}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="fl-place-status" role="status" aria-live="polite">
            {loading ? (
              <>
                <LoaderCircle size={14} className="fl-place-spinner" />
                搜尋中…
              </>
            ) : result?.query === q ? (
              result.error ||
              (places.length
                ? `${places.length} 個地點建議`
                : "未找到建議，可直接輸入地點。")
            ) : (
              "停頓片刻即可搜尋地點"
            )}
          </div>
          <a
            className="fl-place-source"
            href="https://portal.csdi.gov.hk/csdi-webpage/apidoc/LocationSearchAPI"
            target="_blank"
            rel="noreferrer"
          >
            地點資料 © 香港特別行政區政府 · CSDI
          </a>
        </div>
      )}
    </div>
  );
}
