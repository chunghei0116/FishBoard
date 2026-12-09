"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowUpRight,
  Pencil,
  Search,
  Sparkles,
  Camera,
  LayoutGrid,
  LayoutList,
} from "lucide-react";
import { useFishLog } from "./provider";
import {
  summarizeSpecies,
  sortCatches,
  speciesName,
  catchTimeLabel,
} from "@/lib/fish-log";
import PixelFish from "./pixel-fish";
import DeleteCatch from "./delete-catch";
import { CatchRows } from "./catch-log";

const CatchEditor = dynamic(() => import("./add-catch"), { ssr: false });

type CollectionSort = "recent" | "count" | "length";

/* Curated Hong Kong Waters Target Fishdex Entries (shown as ??? silhouette until caught) */
const JOHTO_HK_TARGETS = [
  { id: "target-yellowfin", chineseName: "黃腳鱲", englishName: "Yellowfin Seabream", tags: ["礁石", "沿岸"] },
  { id: "target-black-bream", chineseName: "黑沙立", englishName: "Black Seabream", tags: ["碼頭", "夜釣"] },
  { id: "target-scorpionfish", chineseName: "石狗公", englishName: "Red Scorpionfish", tags: ["礁石", "底棲"] },
  { id: "target-seabass", chineseName: "海鱸", englishName: "Japanese Seabass", tags: ["深水", "路亞"] },
  { id: "target-grouper", chineseName: "青斑", englishName: "Orange-spotted Grouper", tags: ["礁石", "深水"] },
  { id: "target-snapper", chineseName: "紅鮪", englishName: "Mangrove Jack", tags: ["夜釣", "大物"] },
  { id: "target-mackerel", chineseName: "池魚", englishName: "Jack Mackerel", tags: ["碼頭", "表層"] },
  { id: "target-rabbitfish", chineseName: "泥鯭", englishName: "Rabbitfish", tags: ["沿岸", "群游"] },
] as const;

function LockedFishSilhouette() {
  return (
    <svg
      viewBox="0 0 64 36"
      className="hgss-locked-silhouette"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="6" y="10" width="6" height="16" fill="currentColor" />
      <rect x="12" y="14" width="6" height="8" fill="currentColor" />
      <rect x="18" y="10" width="28" height="16" fill="currentColor" />
      <rect x="24" y="6" width="16" height="4" fill="currentColor" />
      <rect x="26" y="26" width="12" height="4" fill="currentColor" />
      <rect x="46" y="12" width="8" height="12" fill="currentColor" />
      <rect x="54" y="14" width="4" height="8" fill="currentColor" />
      <rect x="45" y="15" width="3" height="3" fill="#F4F0E0" opacity="0.55" />
    </svg>
  );
}

function deriveHabitatTags(
  speciesId: string,
  catches: ReturnType<typeof useFishLog>["data"]["catches"],
): Array<{ label: string; tone: string }> {
  const mine = catches.filter((c) => c.speciesId === speciesId);
  const tags: Array<{ label: string; tone: string }> = [];
  const hasNight = mine.some((c) => c.period === "evening");
  const hasMorning = mine.some((c) => c.period === "morning");
  const text = mine.map((c) => `${c.location} ${c.lure || ""} ${c.note || ""}`).join(" ");

  if (/礁|石|島|洲|東龍/.test(text)) tags.push({ label: "礁石", tone: "reef" });
  else if (/海峽|深|艇|船|鯉魚門|汲水門/.test(text)) tags.push({ label: "深水", tone: "water" });
  else tags.push({ label: "沿岸水域", tone: "water" });

  if (hasNight) tags.push({ label: "夜釣", tone: "night" });
  if (hasMorning) tags.push({ label: "朝釣", tone: "morning" });
  if (mine.some((c) => (c.length ?? 0) >= 35)) tags.push({ label: "大物", tone: "danger" });

  return tags.slice(0, 3);
}

function bestWeightForSpecies(
  speciesId: string,
  catches: ReturnType<typeof useFishLog>["data"]["catches"],
) {
  const maxW = catches
    .filter((c) => c.speciesId === speciesId)
    .reduce((m, c) => Math.max(m, c.weight ?? 0), 0);
  if (!maxW) return "";
  return maxW >= 1000 ? `${(maxW / 1000).toFixed(2)} kg` : `${maxW} g`;
}

export function Collection() {
  const { data, loading } = useFishLog();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<CollectionSort>("recent");
  const [layoutMode, setLayoutMode] = useState<"grid" | "list">("grid");
  const [showLocked, setShowLocked] = useState(true);

  const allSpecies = useMemo(
    () => summarizeSpecies(data.species, data.catches),
    [data.species, data.catches],
  );

  const lockedTargets = useMemo(() => {
    const caughtNames = new Set(
      allSpecies.flatMap((s) => [
        s.chineseName?.trim().toLocaleLowerCase(),
        s.englishName?.trim().toLocaleLowerCase(),
      ]),
    );
    return JOHTO_HK_TARGETS.filter(
      (t) =>
        !caughtNames.has(t.chineseName.toLocaleLowerCase()) &&
        !caughtNames.has(t.englishName.toLocaleLowerCase()),
    );
  }, [allSpecies]);

  const visibleSpecies = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const matched = q
      ? allSpecies.filter((s) =>
          [s.chineseName, s.englishName, s.scientificName]
            .join(" ")
            .toLocaleLowerCase()
            .includes(q),
        )
      : allSpecies;

    return [...matched].sort((a, b) => {
      if (sortBy === "count") return b.totalCaught - a.totalCaught;
      if (sortBy === "length") return (b.bestLength ?? 0) - (a.bestLength ?? 0);
      return (b.firstCaughtDate || "").localeCompare(a.firstCaughtDate || "");
    });
  }, [allSpecies, query, sortBy]);

  const totalDexSlots = allSpecies.length + lockedTargets.length;
  const progressPct = totalDexSlots
    ? Math.round((allSpecies.length / totalDexSlots) * 100)
    : 0;

  return (
    <>
      <div className="fl-page-heading fl-collection-header">
        <div>
          <span className="fl-eyebrow">JOHTO FISHDEX // POKÉDEX</span>
          <h1>
            魚類圖鑑<span className="fl-heading-count">{allSpecies.length}</span>
          </h1>
          <p>每收服一個新魚種，像素標本即刻由剪影解鎖成全彩圖鑑紀錄！</p>
        </div>

        <div className="fl-collection-progress" aria-label="圖鑑收藏進度">
          <div className="hgss-hp-wrap">
            <div className="hgss-hp-head">
              <span>圖鑑完成度</span>
              <strong>
                {allSpecies.length} / {totalDexSlots}
              </strong>
            </div>
            <div
              className="hgss-hp-shell"
              role="progressbar"
              aria-label="圖鑑完成度"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="hgss-hp-tag">DEX</span>
              <div className="hgss-hp-track">
                <div
                  className={`hgss-hp-fill ${progressPct >= 55 ? "is-green" : progressPct >= 25 ? "is-yellow" : "is-red"}`}
                  style={{ width: `${Math.max(allSpecies.length > 0 ? 8 : 0, progressPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fl-collection-toolbar">
        <label className="fl-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜尋魚種"
            placeholder="搜尋中英文魚名或學名…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <div className="fl-sort-bar" role="group" aria-label="圖鑑排序">
            {(
              [
                ["recent", "最新解鎖"],
                ["count", "釣獲最多"],
                ["length", "最大 PB"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`fl-sort-chip${sortBy === key ? " is-active" : ""}`}
                aria-pressed={sortBy === key}
                onClick={() => setSortBy(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`fl-sort-chip${showLocked ? " is-active" : ""}`}
            aria-pressed={showLocked}
            onClick={() => setShowLocked((v) => !v)}
          >
            {showLocked ? "隱藏 ???" : "顯示未解鎖"}
          </button>

          <div className="fl-view-switch" role="group" aria-label="圖鑑檢視模式">
            <button
              type="button"
              aria-pressed={layoutMode === "grid"}
              onClick={() => setLayoutMode("grid")}
              title="圖鑑格仔模式"
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>格仔</span>
            </button>
            <button
              type="button"
              aria-pressed={layoutMode === "list"}
              onClick={() => setLayoutMode("list")}
              title="圖鑑清單模式"
            >
              <LayoutList size={14} aria-hidden="true" />
              <span>清單</span>
            </button>
          </div>
        </div>
      </div>

      <div className={`fl-collection${layoutMode === "list" ? " is-list-mode" : ""}`}>
        {visibleSpecies.map((fish, index) => {
          const tags = deriveHabitatTags(fish.id, data.catches);
          const bestWeight = bestWeightForSpecies(fish.id, data.catches);
          return (
            <Link className="fl-species-card" key={fish.id} href={`/species/${fish.id}`}>
              {layoutMode === "grid" && (
                <div className="fl-species-card-head">
                  <span className="fl-species-number">
                    #{String(index + 1).padStart(3, "0")}
                  </span>
                  <span className="fl-species-badge">已收服</span>
                </div>
              )}

              <div className="fl-species-stage">
                <PixelFish species={fish} />
              </div>

              <div className="min-w-0">
                {layoutMode === "list" && (
                  <div className="fl-species-card-head mb-1">
                    <span className="fl-species-number">
                      #{String(index + 1).padStart(3, "0")}
                    </span>
                    <span className="fl-species-badge">已收服</span>
                  </div>
                )}
                <h2>{speciesName(fish)}</h2>
                {fish.chineseName && fish.englishName && (
                  <p>{fish.englishName.toUpperCase()}</p>
                )}
                <div className="hgss-dex-tags">
                  {tags.map((tag) => (
                    <span key={tag.label} className={`hgss-badge hgss-badge-${tag.tone}`}>
                      {tag.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="fl-species-stats">
                <span>{fish.totalCaught} 尾釣獲</span>
                <span>
                  PB {fish.bestLength ? `${fish.bestLength}cm` : "—"}
                  {bestWeight ? ` · ${bestWeight}` : ""}
                </span>
              </div>
            </Link>
          );
        })}

        {showLocked &&
          !query.trim() &&
          lockedTargets.map((target, idx) => {
            const dexNum = visibleSpecies.length + idx + 1;
            return (
              <div
                className="fl-species-card is-locked"
                key={target.id}
                aria-label={`未解鎖圖鑑編號 ${dexNum}`}
              >
                {layoutMode === "grid" && (
                  <div className="fl-species-card-head">
                    <span className="fl-species-number">
                      #{String(dexNum).padStart(3, "0")}
                    </span>
                    <span className="fl-species-badge">未發現</span>
                  </div>
                )}

                <div className="fl-species-stage">
                  <LockedFishSilhouette />
                </div>

                <div className="min-w-0">
                  {layoutMode === "list" && (
                    <div className="fl-species-card-head mb-1">
                      <span className="fl-species-number">
                        #{String(dexNum).padStart(3, "0")}
                      </span>
                      <span className="fl-species-badge">未發現</span>
                    </div>
                  )}
                  <h2>???</h2>
                  <p>UNKNOWN SPECIES</p>
                  <div className="hgss-dex-tags">
                    {target.tags.map((t) => (
                      <span key={t} className="hgss-badge hgss-badge-silver">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="fl-species-stats">
                  <span>0 尾釣獲</span>
                  <span>等待解鎖</span>
                </div>
              </div>
            );
          })}
      </div>

      {!visibleSpecies.length && !loading && (
        <div className="fl-empty mt-4">
          <h2>{allSpecies.length ? "找不到符合的魚種" : "尚未收服任何魚種"}</h2>
          <p>
            {allSpecies.length
              ? "試下清除搜尋字詞。"
              : "新增第一筆漁獲後，專屬全彩像素魚就會正式登錄圖鑑！"}
          </p>
        </div>
      )}
    </>
  );
}

export function SpeciesDetail({ id }: { id: string }) {
  const { data, loading } = useFishLog();
  const all = summarizeSpecies(data.species, data.catches);
  const idx = all.findIndex((s) => s.id === id);
  const fish = all[idx];
  if (loading && !fish) return null;
  if (!fish) return <Missing />;

  const tags = deriveHabitatTags(fish.id, data.catches);
  const bestWeight = bestWeightForSpecies(fish.id, data.catches);
  const speciesCatches = sortCatches(data.catches.filter((c) => c.speciesId === id));
  const sizeRatingPct = Math.min(100, Math.round(((fish.bestLength ?? 15) / 60) * 100));

  return (
    <>
      <Link className="fl-back" href="/collection">
        <ArrowLeft size={15} /> 返回魚類圖鑑
      </Link>

      <section className="fl-species-hero">
        <div className="fl-detail-fish">
          <PixelFish species={fish} />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="fl-eyebrow">
              FISHDEX #{String(idx + 1).padStart(3, "0")}
            </span>
            {tags.map((t) => (
              <span key={t.label} className={`hgss-badge hgss-badge-${t.tone}`}>
                {t.label}
              </span>
            ))}
          </div>
          <h1>{speciesName(fish)}</h1>
          {fish.chineseName && fish.englishName && (
            <p className="fl-latin">{fish.englishName.toUpperCase()}</p>
          )}
          <p className="fl-scientific">{fish.scientificName || "學名待考證"}</p>

          <div className="mt-3 mb-4 max-w-sm">
            <div className="hgss-hp-wrap">
              <div className="hgss-hp-head">
                <span>體型評價</span>
                <strong>
                  {fish.bestLength ? `${fish.bestLength} cm` : "—"}
                  {bestWeight ? ` / ${bestWeight}` : ""}
                </strong>
              </div>
              <div className="hgss-hp-shell">
                <span className="hgss-hp-tag">SIZE</span>
                <div className="hgss-hp-track">
                  <div
                    className={`hgss-hp-fill ${sizeRatingPct >= 65 ? "is-red" : sizeRatingPct >= 35 ? "is-yellow" : "is-green"}`}
                    style={{ width: `${Math.max(12, sizeRatingPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="fl-stats">
            <div>
              <b>{fish.totalCaught}</b>
              <span>收服次數</span>
            </div>
            <div>
              <b>
                {fish.bestLength ?? "—"}
                <small> cm</small>
              </b>
              <span>最高紀錄 (PB)</span>
            </div>
            <div>
              <b className="fl-stat-date">{fish.firstCaughtDate}</b>
              <span>初次相遇</span>
            </div>
          </div>
        </div>
      </section>

      <div className="fl-section-header">
        <div>
          <span className="fl-eyebrow">ENCOUNTER HISTORY</span>
          <h2>釣獲紀錄歷史</h2>
        </div>
      </div>
      <CatchRows catches={speciesCatches} species={data.species} view="table" />
    </>
  );
}

export function CatchDetail({ id }: { id: string }) {
  const [editing, setEditing] = useState(false);
  const [mediaTab, setMediaTab] = useState<"both" | "photo" | "pixel">("both");
  const { data, loading } = useFishLog();
  const record = data.catches.find((c) => c.id === id);
  const fish = data.species.find((s) => s.id === record?.speciesId);
  if (loading && (!record || !fish)) return null;
  if (!record || !fish) return <Missing />;

  const speciesBest = data.catches
    .filter((c) => c.speciesId === fish.id)
    .reduce((m, c) => Math.max(m, c.length ?? 0), 0);
  const isPersonalBest = Boolean(record.length && record.length >= speciesBest);

  const outingFields: Array<[string, string | undefined, boolean?]> = [
    ["日期", record.date],
    ["時段", catchTimeLabel(record)],
    ["出沒釣點", record.location, true],
    ["體長", record.length ? `${record.length} cm` : undefined],
    [
      "重量",
      record.weight
        ? record.weight >= 1000
          ? `${(record.weight / 1000).toFixed(2)} kg`
          : `${record.weight} g`
        : undefined,
    ],
  ];

  const gearFields: Array<[string, string | undefined]> = [
    ["釣竿", record.rod],
    ["魚輪", record.reel],
    ["主線", record.line],
    ["前導線", record.leaderLine],
    ["路亞／魚餌", record.lure],
  ];

  return (
    <>
      <Link className="fl-back" href="/journal#catch-log">
        <ArrowLeft size={15} /> 返回漁獲紀錄
      </Link>
      <div className="fl-detail-heading">
        <div className="fl-detail-title">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <p className="fl-eyebrow m-0">CATCH SUMMARY</p>
            {isPersonalBest && (
              <span className="hgss-badge hgss-badge-danger">大物 PB 紀錄！</span>
            )}
            {record.period === "evening" && (
              <span className="hgss-badge hgss-badge-night">夜釣</span>
            )}
            {record.period === "morning" && (
              <span className="hgss-badge hgss-badge-morning">朝釣</span>
            )}
          </div>
          <h1>{speciesName(fish)}</h1>
          <Link className="fl-species-link" href={`/species/${fish.id}`}>
            打開魚類圖鑑資料 <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="fl-detail-actions">
          <button
            type="button"
            className="fl-edit-catch"
            onClick={() => setEditing(true)}
          >
            <Pencil size={14} aria-hidden="true" /> 編輯紀錄
          </button>
          <DeleteCatch id={record.id} name={speciesName(fish)} />
        </div>
      </div>

      <div className="fl-catch-detail">
        <div className="fl-detail-media-col">
          <div className="fl-media-tabs" role="group" aria-label="檢視模式">
            <button
              type="button"
              aria-pressed={mediaTab === "both"}
              onClick={() => setMediaTab("both")}
            >
              全部
            </button>
            <button
              type="button"
              aria-pressed={mediaTab === "pixel"}
              onClick={() => setMediaTab("pixel")}
            >
              <Sparkles size={12} aria-hidden="true" /> 像素標本
            </button>
            <button
              type="button"
              aria-pressed={mediaTab === "photo"}
              onClick={() => setMediaTab("photo")}
            >
              <Camera size={12} aria-hidden="true" /> 實拍魚相
            </button>
          </div>

          {mediaTab !== "photo" && (
            <div className="fl-detail-pixel">
              <PixelFish species={fish} />
              <span>像素圖鑑標本</span>
            </div>
          )}

          {mediaTab !== "pixel" && (
            <figure className="fl-original">
              {record.photo ? (
                <img src={record.photo} alt={`${speciesName(fish)}原始魚相`} />
              ) : (
                <div>未提供實拍魚相</div>
              )}
              <figcaption>實拍魚相</figcaption>
            </figure>
          )}
        </div>

        <div className="fl-detail-info-col">
          <dl className="fl-spec-grid">
            {outingFields.map(([label, value, wide]) => (
              <div className={`fl-spec-card${wide ? " is-wide" : ""}`} key={label}>
                <dt>{label}</dt>
                <dd>{value || "未記錄"}</dd>
              </div>
            ))}
          </dl>

          <section className="fl-gear-snapshot" aria-label="當日道具裝備快照">
            <div className="fl-gear-snapshot-head">
              <h2>當日道具箱快照</h2>
              {record.gearName && (
                <span className="hgss-badge hgss-badge-gold">{record.gearName}</span>
              )}
            </div>
            <dl className="fl-field-list">
              {gearFields.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "未記錄"}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="fl-notes relative">
            <h2>釣手冒險筆記</h2>
            <p>{record.note || "今次未有留下額外筆記。"}</p>
            <span className="hgss-caret hgss-card-caret" aria-hidden="true">▼</span>
          </section>
        </div>
      </div>

      {editing && (
        <CatchEditor record={record} onClose={() => setEditing(false)} />
      )}
    </>
  );
}

function Missing() {
  return (
    <div className="fl-empty">
      <span className="fl-eyebrow">404 // NOT FOUND</span>
      <h1>搵唔到呢筆漁獲紀錄。</h1>
      <p>紀錄可能未同步，或者呢條連結已經無效。</p>
      <Link href="/journal" className="hgss-btn hgss-btn-gold mt-3">
        ▶ 返回漁獲紀錄
      </Link>
    </div>
  );
}
