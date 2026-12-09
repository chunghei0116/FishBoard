"use client";
import { useLoading } from "./loading-dialog";
import { useRef, useState } from "react";
import { useFishLog } from "./provider";
import { validateGear, gearChanged } from "@/lib/gear";
import { Check, Disc, Link2, LoaderCircle, Save, Sliders, Spline } from "lucide-react";
import type { GearProfile } from "@/data/types";

const emptyLoadout: GearProfile = { name: "常用釣具" };

const MINIMAL_GEAR_ROWS = [
  { key: "rod" as const, label: "釣竿", placeholder: "例如：Gamakatsu 磯竿 1.5號", Icon: Sliders },
  { key: "reel" as const, label: "絞", placeholder: "例如：Shimano Stella 2500", Icon: Disc },
  { key: "mainLine" as const, label: "主線", placeholder: "例如：PE 1.2 號 (VARIVAS)", Icon: Spline },
  { key: "leaderLine" as const, label: "子線", placeholder: "例如：碳纖 2.0 號 (Seaguar)", Icon: Link2 },
] as const;

export default function Gear({ embedded = false }: { embedded?: boolean }) {
  const { data, loading, demo, saveDemo, refresh } = useFishLog();
  const [edited, setEdited] = useState<GearProfile | null>(null);
  const baseline = data.gear ?? emptyLoadout;
  const draft = edited ?? baseline;
  const dirty = gearChanged(draft, baseline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const pending = useRef(false);

  useLoading(busy, "儲存常用釣具…", 2);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (pending.current || loading || !dirty) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const gear = validateGear({ ...draft, name: draft.name?.trim() || "常用釣具" });
      if (demo) saveDemo({ ...data, gear });
      else {
        const response = await fetch("/api/gear", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(gear),
        });
        const result = (await response.json()) as { error?: string };
        if (!response.ok) throw Error(result.error || "未能儲存裝備。");
        await refresh();
      }
      setEdited(null);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function edit(key: keyof GearProfile, value: string) {
    setEdited({ ...draft, [key]: value });
    setSaved(false);
    setError("");
  }

  return (
    <div className="fl-group-section">
      {embedded ? <h2>常用釣具</h2> : <h1 className="fl-page-title">常用釣具</h1>}

      <form onSubmit={(event) => void save(event)}>
        <div className="fl-list-card">
          {MINIMAL_GEAR_ROWS.map(({ key, label, placeholder, Icon }) => (
            <label className="fl-list-row" key={key}>
              <span className="fl-list-row-label">
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </span>
              <input
                type="text"
                className="fl-gear-input"
                aria-label={label}
                maxLength={160}
                placeholder={placeholder}
                value={draft[key] || ""}
                disabled={busy || loading}
                onChange={(e) => edit(key, e.target.value)}
              />
            </label>
          ))}
        </div>

        {saved && (
          <p className="fl-gear-saved-note" role="status">
            <Check size={14} aria-hidden="true" />
            <span>常用釣具已儲存</span>
          </p>
        )}

        {error && (
          <p className="fl-error-banner mt-3" role="alert">
            {error}
          </p>
        )}

        {dirty && (
          <div className="fl-gear-save-row">
            <span>有未儲存的更改</span>
            <button type="submit" disabled={busy || loading}>
              {busy ? (
                <LoaderCircle size={14} className="fl-gear-saving" aria-hidden="true" />
              ) : (
                <Save size={14} aria-hidden="true" />
              )}
              <span>{busy ? "儲存中…" : "儲存釣具"}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
