"use client";
import { useLoading } from "./loading-dialog";
import { useRef, useState } from "react";
import { useFishLog } from "./provider";
import { gearSlots, validateGear, gearChanged } from "@/lib/gear";
import dynamic from "next/dynamic";
import { Check, LoaderCircle, Save } from "lucide-react";
import type { GearProfile } from "@/data/types";
import { HpProgressBar, RetroCard, TypeBadge } from "./hgss-ui";

type Slot = Exclude<keyof GearProfile, "name">;
type BagPocket = "all" | "rod-reel" | "lure" | "accessories";

const emptyLoadout: GearProfile = { name: "我的岸釣裝備" };
const LoadoutRig = dynamic(() => import("./loadout-rig"), { ssr: false });

const BAG_POCKETS: Array<{
  id: BagPocket;
  label: string;
  slots: Slot[];
}> = [
  { id: "all", label: "全部道具", slots: ["rod", "reel", "mainLine", "leaderLine", "lure"] },
  { id: "rod-reel", label: "釣竿／魚輪", slots: ["rod", "reel"] },
  { id: "lure", label: "路亞／魚餌", slots: ["lure"] },
  { id: "accessories", label: "釣線配件", slots: ["mainLine", "leaderLine"] },
];

const SLOT_RPG_DESC: Record<Slot, { badge: string; tone: "gold" | "silver" | "water" | "reef"; desc: string; placeholder: string }> = {
  rod: {
    badge: "主武器",
    tone: "gold",
    desc: "決定拋投距離同搏魚腰力。記錄常用磯釣竿、岸拋竿或微物路亞竿型號。",
    placeholder: "例如：Shimano Lunamis S90ML",
  },
  reel: {
    badge: "捲線器",
    tone: "silver",
    desc: "負責穩定收線同煞車卸力，面對大物衝刺時保護釣線不斷。",
    placeholder: "例如：Daiwa Certate LT 3000-XH",
  },
  mainLine: {
    badge: "母線",
    tone: "water",
    desc: "連接魚輪與前導線嘅主力釣線，記低 PE 號數或尼龍磅數。",
    placeholder: "例如：PE 1.0 號 8 編",
  },
  leaderLine: {
    badge: "防咬線",
    tone: "reef",
    desc: "防磨防石磨損嘅碳線前導，礁石區釣立魚、石狗公必備。",
    placeholder: "例如：Seaguar 碳線 4 號 (16lb)",
  },
  lure: {
    badge: "誘餌",
    tone: "gold",
    desc: "令目標魚開口咬餌嘅關鍵！可記錄常用鐵板、米諾、軟蟲或生蝦南極蝦。",
    placeholder: "例如：20g 岸拋鐵板 / 青蟲",
  },
};

export default function Gear({ embedded = false }: { embedded?: boolean }) {
  const { data, loading, demo, saveDemo, refresh, user } = useFishLog();
  const [edited, setEdited] = useState<GearProfile | null>(null);
  const baseline = data.gear ?? emptyLoadout;
  const draft = edited ?? baseline;
  const dirty = gearChanged(draft, baseline);
  const [active, setActive] = useState<Slot | null>("rod");
  const [hovered, setHovered] = useState<Slot | null>(null);
  const [pocket, setPocket] = useState<BagPocket>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const pending = useRef(false);
  const equipped = gearSlots.filter(({ key }) => draft[key]?.trim()).length;

  useLoading(busy, "正在整理道具箱…", 2);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (pending.current || loading || !dirty) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const gear = validateGear({ ...draft });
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

  const activePocket = BAG_POCKETS.find((p) => p.id === pocket) ?? BAG_POCKETS[0];
  const visibleSlots = gearSlots.filter((s) => activePocket.slots.includes(s.key));
  const selectedSlotKey: Slot =
    active && activePocket.slots.includes(active)
      ? active
      : visibleSlots[0]?.key ?? "rod";
  const selectedSlotMeta =
    gearSlots.find((s) => s.key === selectedSlotKey) ?? gearSlots[0];
  const selectedRpg = SLOT_RPG_DESC[selectedSlotKey];

  return (
    <>
      <div className="fl-page-heading">
        <span className="fl-eyebrow">TACKLE BOX // HGSS BAG</span>
        {embedded ? (
          <h2>
            道具箱 · 裝備配置<span className="fl-heading-count">{equipped}/5</span>
          </h2>
        ) : (
          <h1>
            道具箱 · 裝備配置<span className="fl-heading-count">{equipped}/5</span>
          </h1>
        )}
      </div>

      <form className="fl-loadout" onSubmit={(event) => void save(event)}>
        <RetroCard
          variant="gold"
          title={`${user?.displayName || "釣手"} 的隨身道具箱`}
          badge={<TypeBadge tone="silver">{equipped} / 5 已裝備</TypeBadge>}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_220px] sm:items-end mb-4">
            <label className="block">
              <span className="block text-xs font-bold mb-1 text-[var(--hgss-ink-soft)]">
                裝備組合名稱
              </span>
              <input
                aria-label="裝備名稱"
                required
                maxLength={80}
                value={draft.name}
                onChange={(e) => edit("name", e.target.value)}
                disabled={busy || loading}
                className="w-full px-3 py-2 border-2 border-[var(--hgss-ink)] rounded bg-[var(--hgss-bg)] font-bold"
              />
            </label>
            <HpProgressBar
              value={equipped}
              max={5}
              tag="GEAR"
              label="裝備完整度"
              valueText={`${equipped}/5`}
              tone="auto"
            />
          </div>

          {/* Bag Category Tabs (釣竿 / 路亞 / 配件) */}
          <div className="hgss-bag-tabs" role="tablist" aria-label="道具箱分類">
            {BAG_POCKETS.map((tab) => {
              const isSelected = pocket === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`hgss-bag-tab${isSelected ? " is-active" : ""}`}
                  onClick={() => {
                    setPocket(tab.id);
                    setActive(tab.slots[0]);
                  }}
                >
                  {isSelected && <span aria-hidden="true">▶</span>}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Left Bag List + Right RPG Item Dialogue Box */}
          <div className="hgss-bag-layout">
            <div className="hgss-bag-list" role="listbox" aria-label="裝備清單">
              {visibleSlots.map(({ key, label }) => {
                const isSel = selectedSlotKey === key;
                const val = draft[key]?.trim();
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    className={`hgss-bag-item${isSel ? " is-selected" : ""}`}
                    onMouseEnter={() => setHovered(key)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setActive(key)}
                  >
                    <span className="hgss-bag-item-left">
                      {isSel ? (
                        <span className="hgss-cursor" aria-hidden="true">▶</span>
                      ) : (
                        <span className="w-2.5 inline-block" aria-hidden="true" />
                      )}
                      <span>{label}</span>
                    </span>
                    <span className="hgss-bag-item-val">
                      {val || "未裝備"}
                    </span>
                  </button>
                );
              })}
            </div>

            <RetroCard showCaret className="hgss-bag-detail">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-base" style={{ fontFamily: "var(--hgss-font-pixel)" }}>
                  {selectedSlotMeta.name}
                </strong>
                <TypeBadge tone={selectedRpg.tone}>{selectedRpg.badge}</TypeBadge>
              </div>
              <p className="m-0 text-xs leading-relaxed text-[var(--hgss-ink-soft)]">
                {selectedRpg.desc}
              </p>
              <label className="block">
                <span className="block text-xs font-bold mb-1">
                  目前裝備型號／規格
                </span>
                <input
                  id={`bag-${selectedSlotKey}`}
                  aria-label={selectedSlotMeta.name}
                  value={draft[selectedSlotKey] || ""}
                  maxLength={160}
                  placeholder={selectedRpg.placeholder}
                  disabled={busy || loading}
                  onChange={(e) => edit(selectedSlotKey, e.target.value)}
                />
              </label>
            </RetroCard>
          </div>
        </RetroCard>

        {/* Preserved Interactive 3D Fishing Rig Stage */}
        <div className="fl-rig-stage mt-4" aria-label="3D 紡車式釣組互動預覽">
          <span className="fl-rig-stage-label">3D 紡車式釣組預覽</span>
          <LoadoutRig active={hovered ?? active} />
          {gearSlots.map(({ key, label, name }) => (
            <div
              key={key}
              className={`fl-rig-slot fl-rig-slot-${key}${active === key ? " is-active" : ""}${draft[key]?.trim() ? " is-equipped" : ""}`}
            >
              <button
                type="button"
                onMouseEnter={() => setHovered(key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(key)}
                onBlur={() => setHovered(null)}
                aria-label={`選擇 ${name}`}
                aria-expanded={active === key}
                disabled={busy || loading}
                onClick={() => {
                  setPocket("all");
                  setActive(key);
                }}
              >
                <span className="fl-rig-slot-label">
                  <i aria-hidden="true" />
                  {label}
                  <span aria-hidden="true">{active === key ? "▼" : "+"}</span>
                </span>
                <span className="fl-rig-slot-value">
                  {draft[key]?.trim() || "點擊設定"}
                </span>
              </button>
            </div>
          ))}
          <span className="fl-rig-stage-note">點選 3D 部位切換上方道具箱欄位</span>
        </div>

        <div className="fl-loadout-feedback" role="status">
          {saved && (
            <>
              <Check size={14} />
              道具箱裝備已寫入存檔！
            </>
          )}
        </div>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
        {dirty && (
          <div className="fl-gear-save-dock">
            <span>道具箱有未儲存更改</span>
            <button type="submit" className="hgss-btn hgss-btn-gold hgss-btn-sm" disabled={busy || loading}>
              {busy ? (
                <LoaderCircle size={15} className="fl-gear-saving" />
              ) : (
                <Save size={15} />
              )}
              {busy ? "寫入中…" : "儲存道具箱"}
            </button>
          </div>
        )}
      </form>
    </>
  );
}
