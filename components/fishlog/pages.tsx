"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowUpRight, Pencil, Search, Sparkles, Camera } from "lucide-react";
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

export function Collection() {
  const { data, loading } = useFishLog();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<CollectionSort>("recent");
  const allSpecies = useMemo(
    () => summarizeSpecies(data.species, data.catches),
    [data.species, data.catches],
  );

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

  const progressPct = Math.min(100, Math.round((allSpecies.length / 20) * 100));

  return (
    <>
      <div className="fl-page-heading fl-collection-header">
        <div>
          <span className="fl-eyebrow">SPECIMEN GALLERY // ARCHIVE</span>
          <h1>
            魚種圖鑑<span className="fl-heading-count">{allSpecies.length}</span>
          </h1>
          <p>每釣獲一個新魚種，專屬透明像素標本便會收錄於深海標本館。</p>
        </div>
        {allSpecies.length > 0 && (
          <div className="fl-collection-progress" aria-label="圖鑑收藏進度">
            <div>
              <span>已解鎖標本</span>
              <strong>{allSpecies.length} 種</strong>
            </div>
            <div className="fl-progress-rail">
              <span style={{ width: `${Math.max(8, progressPct)}%` }} />
            </div>
          </div>
        )}
      </div>

      {allSpecies.length > 0 && (
        <div className="fl-collection-toolbar">
          <label className="fl-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜尋魚種"
              placeholder="搜尋中英文魚名或學名"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="fl-sort-bar" role="group" aria-label="圖鑑排序">
            {(
              [
                ["recent", "最新解鎖"],
                ["count", "釣獲最多"],
                ["length", "最長紀錄"],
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
        </div>
      )}

      <div className="fl-collection">
        {visibleSpecies.map((fish, index) => (
          <Link className="fl-species-card" key={fish.id} href={`/species/${fish.id}`}>
            <div className="fl-species-card-head">
              <span className="fl-species-number">
                SP-{String(index + 1).padStart(2, "0")}
              </span>
              <span className="fl-species-badge">已解鎖</span>
            </div>
            <div className="fl-species-stage">
              <PixelFish species={fish} />
            </div>
            <h2>{speciesName(fish)}</h2>
            {fish.chineseName && fish.englishName && (
              <p>{fish.englishName.toUpperCase()}</p>
            )}
            <div className="fl-species-stats">
              <span>{fish.totalCaught} 次釣獲</span>
              <span>PB {fish.bestLength ?? "—"} cm</span>
            </div>
          </Link>
        ))}
      </div>

      {!visibleSpecies.length && !loading && (
        <div className="fl-empty">
          <h2>{allSpecies.length ? "找不到符合的魚種" : "尚未解鎖魚種"}</h2>
          <p>
            {allSpecies.length
              ? "試下清除搜尋字詞。"
              : "第一筆漁獲儲存後，專屬像素魚就會出現在這份圖鑑之中。"}
          </p>
        </div>
      )}
    </>
  );
}

export function SpeciesDetail({ id }: { id: string }) {
  const { data, loading } = useFishLog();
  const fish = summarizeSpecies(data.species, data.catches).find(
    (s) => s.id === id,
  );
  if (loading && !fish) return null;
  if (!fish) return <Missing />;
  return (
    <>
      <Link className="fl-back" href="/collection">
        <ArrowLeft size={15} /> 返回魚種圖鑑
      </Link>
      <section className="fl-species-hero">
        <div className="fl-detail-fish">
          <PixelFish species={fish} />
        </div>
        <div>
          <span className="fl-eyebrow">SPECIMEN RECORD</span>
          <h1>{speciesName(fish)}</h1>
          {fish.chineseName && fish.englishName && (
            <p className="fl-latin">{fish.englishName.toUpperCase()}</p>
          )}
          <p className="fl-scientific">{fish.scientificName || "學名未記錄"}</p>
          <div className="fl-stats">
            <div>
              <b>{fish.totalCaught}</b>
              <span>釣獲次數</span>
            </div>
            <div>
              <b>
                {fish.bestLength ?? "—"}
                <small> cm</small>
              </b>
              <span>最長紀錄</span>
            </div>
            <div>
              <b className="fl-stat-date">{fish.firstCaughtDate}</b>
              <span>首次釣獲</span>
            </div>
          </div>
        </div>
      </section>
      <div className="fl-section-header">
        <div>
          <span className="fl-eyebrow">HISTORY // RECORDS</span>
          <h2>釣獲歷史</h2>
        </div>
      </div>
      <CatchRows
        catches={sortCatches(data.catches.filter((c) => c.speciesId === id))}
        species={data.species}
        view="table"
      />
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

  const outingFields: Array<[string, string | undefined, boolean?]> = [
    ["日期", record.date],
    ["時段", catchTimeLabel(record)],
    ["地點", record.location, true],
    ["長度", record.length ? `${record.length} cm` : undefined],
    ["重量", record.weight ? `${record.weight} g` : undefined],
  ];

  const gearFields: Array<[string, string | undefined]> = [
    ["釣竿", record.rod],
    ["魚輪", record.reel],
    ["主線", record.line],
    ["前導線", record.leaderLine],
    ["擬餌／魚餌", record.lure],
  ];

  return (
    <>
      <Link className="fl-back" href="/journal#catch-log">
        <ArrowLeft size={15} /> 返回漁獲紀錄
      </Link>
      <div className="fl-detail-heading">
        <div className="fl-detail-title">
          <p className="fl-eyebrow">CATCH RECORD // TELEMETRY</p>
          <h1>{speciesName(fish)}</h1>
          <Link className="fl-species-link" href={`/species/${fish.id}`}>
            查看魚種圖鑑 <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="fl-detail-actions">
          <button
            type="button"
            className="fl-edit-catch"
            onClick={() => setEditing(true)}
          >
            <Pencil size={14} aria-hidden="true" /> 編輯漁獲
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
              <Camera size={12} aria-hidden="true" /> 原始魚相
            </button>
          </div>

          {mediaTab !== "photo" && (
            <div className="fl-detail-pixel">
              <PixelFish species={fish} />
              <span>像素魚標本</span>
            </div>
          )}

          {mediaTab !== "pixel" && (
            <figure className="fl-original">
              {record.photo ? (
                <img src={record.photo} alt={`${speciesName(fish)}原始魚相`} />
              ) : (
                <div>未提供原始魚相</div>
              )}
              <figcaption>原始魚相</figcaption>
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

          <section className="fl-gear-snapshot" aria-label="當日釣組裝備">
            <div className="fl-gear-snapshot-head">
              <h2>釣組快照</h2>
              {record.gearName && <span className="fl-gear-pill">{record.gearName}</span>}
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

          <section className="fl-notes">
            <h2>水邊筆記</h2>
            <p>{record.note || "未記錄"}</p>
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
      <span className="fl-eyebrow">找不到紀錄</span>
      <h1>搵唔到呢條紀錄。</h1>
      <p>紀錄可能未同步，或者呢條連結已經無效。</p>
      <Link href="/journal">返回漁獲紀錄 →</Link>
    </div>
  );
}
