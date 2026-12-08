"use client";
import { useLoading } from "./loading-dialog";
import { useEffect, useRef, useState } from "react";
import { useContentNavigation as useRouter } from "./content-navigation";
import {
  X,
  Camera,
  Sun,
  Moon,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Check,
} from "lucide-react";
import { useFishLog } from "./provider";
import { LocationInput } from "./location-input";
import {
  validateCatch,
  validateSpeciesNames,
  speciesName,
} from "@/lib/fish-log";
import { preparePhoto } from "@/lib/photo-upload";
import type { Catch, Dataset } from "@/data/types";

const STEPS = [
  { id: 1, code: "01", label: "魚種與相片" },
  { id: 2, code: "02", label: "時間與釣點" },
  { id: 3, code: "03", label: "釣組與筆記" },
] as const;

function dataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("圖片讀取失敗"));
    reader.readAsDataURL(file);
  });
}

async function aiReference(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 511 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(image.width * scale));
  canvas.height = Math.max(1, Math.floor(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    image.close();
    throw Error("未能準備生圖參考相");
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("未能縮小參考相"))),
      "image/png",
    ),
  );
  return new File([blob], "reference.png", { type: "image/png" });
}

export default function AddCatch({
  onClose,
  record,
  initialLocation,
}: {
  onClose?: () => void;
  record?: Catch;
  initialLocation?: { location: string; latitude: number; longitude: number };
}) {
  const { data, demo, user, config, saveDemo, refresh } = useFishLog();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [speciesId, setSpeciesId] = useState(
    record?.speciesId || data.species[0]?.id || "new",
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [period, setPeriod] = useState<"morning" | "evening" | "">(
    record?.period || "",
  );
  const [error, setError] = useState("");
  const [setup, setSetup] = useState({
    rod: record?.rod || "",
    reel: record?.reel || "",
    line: record?.line || "",
    leaderLine: record?.leaderLine || "",
    lure: record?.lure || "",
  });
  const [gearName, setGearName] = useState(record?.gearName || "");
  const request = useRef<string | null>(null);
  const submitting = useRef(false);
  const isNew = speciesId === "new";
  const dialog = useRef<HTMLDialogElement>(null);

  useLoading(
    busy || preparing,
    preparing
      ? "準備魚相…"
      : record
        ? "更新漁獲…"
        : isNew
          ? "生成像素魚並儲存…"
          : "儲存漁獲…",
    2,
  );

  const photoSelection = useRef(0);
  useEffect(() => {
    const element = dialog.current;
    const selection = photoSelection;
    const previous = document.body.style.overflow;
    element?.showModal();
    element?.querySelector("select")?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      selection.current++;
      element?.close();
      document.body.style.overflow = previous;
    };
  }, []);

  function dismiss() {
    if (busy || preparing) return;
    dialog.current?.close();
    if (onClose) onClose();
    else router.replace("/");
  }

  function dismissAfterSave() {
    dialog.current?.close();
    onClose?.();
  }

  async function choose(file: File | undefined) {
    const selection = ++photoSelection.current;
    request.current = null;
    setError("");
    setPhoto(null);
    setPreview("");
    if (!file) return;
    setPreparing(true);
    try {
      const optimized = await preparePhoto(file);
      const nextPreview = await dataURL(optimized);
      if (photoSelection.current !== selection) return;
      setPhoto(optimized);
      setPreview(nextPreview);
    } catch (error) {
      if (photoSelection.current === selection)
        setError((error as Error).message);
    } finally {
      if (photoSelection.current === selection) setPreparing(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || preparing) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const id = record?.id || request.current || crypto.randomUUID();
      request.current = id;
      const nextSpeciesId = isNew ? id : speciesId;
      const raw: Record<string, unknown> = {};
      for (const key of [
        "date",
        "period",
        "location",
        "rod",
        "reel",
        "line",
        "leaderLine",
        "lure",
        "note",
      ])
        raw[key] = form.get(key) || undefined;
      raw.gearName = gearName || undefined;
      form.set("gearName", gearName);
      raw.speciesId = nextSpeciesId;
      if (record?.time) raw.time = record.time;
      for (const key of ["length", "weight", "latitude", "longitude"]) {
        const value = form.get(key);
        if (value !== null && value !== "") raw[key] = Number(value);
      }
      const input = validateCatch(raw);
      if (record) {
        if (demo) {
          saveDemo({
            ...data,
            catches: data.catches.map((c) =>
              c.id === record.id ? { ...c, ...input } : c,
            ),
          });
        } else {
          if (!user) throw Error("請先登入私人帳戶");
          const response = await fetch(
            `/api/fishlog/catches/${encodeURIComponent(record.id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...input,
                expectedUpdatedAt: record.updatedAt || record.created || null,
              }),
            },
          );
          const result = (await response.json()) as { error?: string };
          if (!response.ok)
            throw Error(result.error || "未能更新紀錄，請重試。");
          await refresh();
        }
        dismissAfterSave();
        return;
      }
      if (demo) {
        if (isNew) throw Error("新增魚種需要登入並使用生圖服務。");
        const nextRecord: Catch = {
          ...input,
          id,
          photo: photo ? await dataURL(photo) : undefined,
        };
        const next: Dataset = {
          ...data,
          species: data.species,
          catches: [...data.catches, nextRecord],
        };
        saveDemo(next);
        router.push(`/catches/${id}`);
        return;
      }
      if (!user) throw Error("請先登入私人帳戶");
      if (isNew) {
        if (!photo) throw Error("新魚種需要魚相，請先加入魚相。");
        if (!config?.generationReady)
          throw Error("像素魚生成暫時未能使用，請稍後再試。");
        validateSpeciesNames({
          chineseName: form.get("chineseName"),
          englishName: form.get("englishName"),
        });
      }
      form.set("speciesId", speciesId);
      form.set("requestId", id);
      if (photo) form.set("photo", photo);
      else form.delete("photo");
      if (isNew && photo) form.set("reference", await aiReference(photo));
      const r = await fetch("/api/fishlog", { method: "POST", body: form });
      const response = (await r.json()) as { id: string; error?: string };
      if (!r.ok) throw Error(response.error || "未能儲存，請再試");
      await refresh();
      router.push(`/catches/${response.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  const locationSeed = record ?? initialLocation;

  return (
    <dialog
      ref={dialog}
      className="fl-catch-dialog"
      aria-labelledby="add-catch-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="fl-dialog-handle" aria-hidden="true" />
      <header className="fl-dialog-header">
        <div>
          <span className="fl-dialog-eyebrow">
            {record ? "EDIT ENTRY" : `QUICK LOG // STEP ${step} OF 3`}
          </span>
          <h2 id="add-catch-title">{record ? "編輯漁獲" : "新增漁獲"}</h2>
        </div>
        <button
          type="button"
          className="fl-dialog-close"
          onClick={dismiss}
          disabled={busy || preparing}
          aria-label={record ? "關閉編輯漁獲" : "關閉新增漁獲"}
        >
          <X size={18} />
        </button>
      </header>

      {/* Luminous 3-Step Horizontal Progress Bar */}
      <nav className="fl-step-nav" aria-label="表單步驟">
        <div
          className="fl-step-track"
          style={{ ["--step-progress" as string]: `${(step / 3) * 100}%` }}
          aria-hidden="true"
        />
        {STEPS.map((item) => {
          const active = step === item.id;
          const done = step > item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`fl-step-tab${active ? " is-active" : ""}${done ? " is-done" : ""}`}
              aria-current={active ? "step" : undefined}
              onClick={() => setStep(item.id)}
            >
              <span className="fl-step-code">
                {done ? <Check size={11} aria-hidden="true" /> : item.code}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <form
        className="fl-form"
        aria-busy={busy}
        inert={busy}
        onSubmit={(event) => void save(event)}
        onChange={() => {
          if (!busy) request.current = null;
        }}
      >
        <div className="fl-dialog-body">
          <fieldset disabled={busy || preparing} className="fl-dialog-fields">
            {/* STEP 1: Photo, Species & Measurements */}
            <div className={`fl-step-pane${step === 1 ? " is-active" : ""}`}>
              {!record && (
                <label className="fl-photo-picker">
                  <input
                    name="photo"
                    required={isNew}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => void choose(event.target.files?.[0])}
                  />
                  {preview ? (
                    <img src={preview} alt="待儲存的魚相" />
                  ) : (
                    <span className="fl-photo-icon">
                      <Camera size={20} />
                    </span>
                  )}
                  <span>
                    <b>{preview ? "更換魚相" : "拖放或上載魚相"}</b>
                    <small>
                      {preparing
                        ? "處理圖片中…"
                        : photo
                          ? `${(photo.size / 1024 / 1024).toFixed(2)} MB · 已準備上傳`
                          : isNew
                            ? "新魚種必須提供魚相以生成透明像素圖鑑"
                            : "支援 JPG / PNG / WebP，自動壓縮"}
                    </small>
                  </span>
                </label>
              )}

              <div className="fl-form-grid">
                <label className="fl-wide">
                  魚種
                  <select
                    autoFocus
                    value={speciesId}
                    onChange={(event) => setSpeciesId(event.target.value)}
                  >
                    {data.species.map((s) => (
                      <option key={s.id} value={s.id}>
                        {speciesName(s)}
                      </option>
                    ))}
                    {!record && <option value="new">＋ 新魚種</option>}
                  </select>
                </label>

                {isNew && (
                  <>
                    <label>
                      中文魚名
                      <input
                        name="chineseName"
                        maxLength={80}
                        aria-describedby="fish-name-hint"
                      />
                    </label>
                    <label>
                      英文魚名
                      <input
                        name="englishName"
                        maxLength={100}
                        aria-describedby="fish-name-hint"
                      />
                    </label>
                    <small className="fl-wide fl-name-hint" id="fish-name-hint">
                      中文或英文，填一個即可。
                    </small>
                    <p className="fl-wide fl-ai-hint">
                      <Sparkles size={15} aria-hidden="true" />
                      新魚種會根據上載魚相自動生成透明像素魚圖鑑。
                    </p>
                  </>
                )}

                <label className="fl-measurement">
                  長度
                  <span className="fl-unit-input">
                    <input
                      name="length"
                      defaultValue={record?.length ?? ""}
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="1000"
                      inputMode="decimal"
                      placeholder="—"
                    />
                    <span>cm</span>
                  </span>
                </label>

                <label className="fl-measurement">
                  重量
                  <span className="fl-unit-input">
                    <input
                      name="weight"
                      defaultValue={record?.weight ?? ""}
                      type="number"
                      step="1"
                      min="1"
                      max="1000000"
                      inputMode="decimal"
                      placeholder="—"
                    />
                    <span>g</span>
                  </span>
                </label>
              </div>
            </div>

            {/* STEP 2: Date, Time Period & Location */}
            <div className={`fl-step-pane${step === 2 ? " is-active" : ""}`}>
              <div className="fl-form-grid">
                <label>
                  日期
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={
                      record?.date ||
                      new Date().toLocaleDateString("en-CA", {
                        timeZone: "Asia/Hong_Kong",
                      })
                    }
                  />
                </label>
                <fieldset className="fl-period-field">
                  <legend>時段</legend>
                  <div className="fl-period-switch">
                    {[
                      { value: "morning", label: "早上", Icon: Sun },
                      { value: "evening", label: "晚上", Icon: Moon },
                    ].map(({ value, label, Icon }) => (
                      <label key={value}>
                        <input
                          type="radio"
                          name="period"
                          value={value}
                          checked={period === value}
                          onChange={() =>
                            setPeriod(value as "morning" | "evening")
                          }
                        />
                        <span>
                          <Icon size={14} />
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <LocationInput initial={locationSeed} />
              </div>
            </div>

            {/* STEP 3: Gear Snapshot & Notes */}
            <div className={`fl-step-pane${step === 3 ? " is-active" : ""}`}>
              {data.gear && (
                <button
                  type="button"
                  className="fl-apply-gear"
                  onClick={() => {
                    setSetup({
                      rod: data.gear?.rod || "",
                      reel: data.gear?.reel || "",
                      line: data.gear?.mainLine || "",
                      leaderLine: data.gear?.leaderLine || "",
                      lure: data.gear?.lure || "",
                    });
                    setGearName(data.gear?.name || "");
                  }}
                >
                  一鍵套用 3D 個人釣組 · {data.gear.name}
                </button>
              )}
              <div className="fl-form-grid">
                {[
                  ["rod", "釣竿"],
                  ["reel", "魚輪"],
                  ["line", "主線"],
                  ["leaderLine", "前導線"],
                  ["lure", "擬餌／魚餌"],
                ].map(([name, label]) => (
                  <label key={name}>
                    {label}
                    <input
                      name={name}
                      maxLength={160}
                      value={setup[name as keyof typeof setup]}
                      onChange={(e) => {
                        setSetup((prev) => ({
                          ...prev,
                          [name]: e.target.value,
                        }));
                        setGearName("");
                      }}
                    />
                  </label>
                ))}
                <label className="fl-wide">
                  水邊筆記
                  <textarea
                    name="note"
                    defaultValue={record?.note || ""}
                    maxLength={4000}
                    placeholder="記下潮水、天氣、泳層或魚訊…"
                  />
                </label>
              </div>
            </div>
          </fieldset>
        </div>

        {error && (
          <p className="fl-error fl-dialog-error" role="alert">
            {error}
          </p>
        )}

        <footer className="fl-dialog-footer">
          <div className="fl-dialog-footer-left">
            {step > 1 ? (
              <button
                type="button"
                className="fl-cancel"
                disabled={busy || preparing}
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ArrowLeft size={14} aria-hidden="true" /> 上一步
              </button>
            ) : (
              <button
                type="button"
                className="fl-cancel"
                disabled={busy || preparing}
                onClick={dismiss}
              >
                取消
              </button>
            )}
          </div>
          <div className="fl-dialog-footer-right">
            {step < 3 && (
              <button
                type="button"
                className="fl-secondary"
                disabled={busy || preparing}
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              >
                下一步 <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              className="fl-primary"
              disabled={busy || preparing}
            >
              {busy
                ? "儲存中…"
                : preparing
                  ? "處理圖片中…"
                  : record
                    ? "儲存修改"
                    : "儲存漁獲"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
