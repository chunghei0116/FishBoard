"use client";
import { useLoading } from "./loading-dialog";
import { useEffect, useRef, useState } from "react";
import { useContentNavigation as useRouter } from "./content-navigation";
import { Camera, ChevronDown, Moon, Sun } from "lucide-react";
import { useFishLog } from "./provider";
import { LocationInput } from "./location-input";
import {
  validateCatch,
  validateSpeciesNames,
  speciesName,
} from "@/lib/fish-log";
import { preparePhoto } from "@/lib/photo-upload";
import type { Catch, Dataset } from "@/data/types";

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
  const formRef = useRef<HTMLFormElement>(null);

  useLoading(
    busy || preparing,
    preparing
      ? "處理相片中…"
      : record
        ? "更新記錄中…"
        : isNew
          ? "儲存並建立魚種圖鑑…"
          : "儲存記錄中…",
    2,
  );

  const photoSelection = useRef(0);
  useEffect(() => {
    const element = dialog.current;
    const selection = photoSelection;
    const previous = document.body.style.overflow;
    element?.showModal();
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
    } catch (e) {
      if (photoSelection.current === selection) setError((e as Error).message);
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

      for (const key of ["length", "latitude", "longitude"]) {
        const value = form.get(key);
        if (value !== null && value !== "") raw[key] = Number(value);
      }

      // UI enters weight in kg (matching Prototype 02); convert to grams for storage/API compatibility
      const weightKgVal = form.get("weightKg");
      if (weightKgVal !== null && weightKgVal !== "") {
        const grams = Math.round(Number(weightKgVal) * 1000);
        raw.weight = grams;
        form.set("weight", String(grams));
      } else {
        form.delete("weight");
      }
      form.delete("weightKg");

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
            throw Error(result.error || "未能更新記錄，請重試。");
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
        dismissAfterSave();
        router.push(`/catches/${id}`);
        return;
      }

      if (!user) throw Error("請先登入私人帳戶");
      if (isNew) {
        if (!photo) throw Error("新魚種需要提供魚相以建立圖鑑。");
        if (!config?.generationReady)
          throw Error("魚種圖鑑生成暫時未能使用，請稍後再試。");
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
      dismissAfterSave();
      router.push(`/catches/${response.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  const locationSeed = record ?? initialLocation;
  const defaultWeightKg =
    record?.weight !== undefined && record.weight > 0
      ? String(Number((record.weight / 1000).toFixed(2)))
      : "";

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
      {/* Prototype 02 Top Bar: 取消 | 新增漁獲 | 儲存 */}
      <header className="fl-dialog-nav">
        <button
          type="button"
          className="fl-nav-text-btn is-left"
          disabled={busy || preparing}
          onClick={dismiss}
        >
          取消
        </button>
        <h2 id="add-catch-title">{record ? "編輯漁獲" : "新增漁獲"}</h2>
        <button
          type="button"
          className="fl-nav-text-btn is-right"
          disabled={busy || preparing}
          onClick={() => formRef.current?.requestSubmit()}
        >
          儲存
        </button>
      </header>

      <form
        ref={formRef}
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
            {/* 1. Centered Square Photo Picker */}
            {!record && (
              <label className={`fl-photo-square${preview ? " has-photo" : ""}`}>
                <input
                  name="photo"
                  required={isNew}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => void choose(event.target.files?.[0])}
                />
                {preview && <img src={preview} alt="待儲存的魚相" />}
                <span className="fl-photo-overlay">
                  <Camera size={22} strokeWidth={1.8} aria-hidden="true" />
                  <span>
                    {preparing
                      ? "處理中…"
                      : preview
                        ? "+ 更換相片"
                        : "+ 上載魚相"}
                  </span>
                </span>
              </label>
            )}

            {/* 2. Species Selection */}
            <label className="fl-field">
              <span>魚種名稱</span>
              <select
                value={speciesId}
                onChange={(event) => setSpeciesId(event.target.value)}
              >
                {data.species.map((s) => (
                  <option key={s.id} value={s.id}>
                    {speciesName(s)}
                  </option>
                ))}
                {!record && <option value="new">＋ 新增魚種</option>}
              </select>
            </label>

            {isNew && (
              <>
                <div className="fl-field-row-2">
                  <label className="fl-field">
                    <span>中文魚名</span>
                    <input
                      name="chineseName"
                      maxLength={80}
                      placeholder="例如：細鱗"
                      aria-describedby="fish-name-hint"
                    />
                  </label>
                  <label className="fl-field">
                    <span>英文魚名</span>
                    <input
                      name="englishName"
                      maxLength={100}
                      placeholder="選填"
                      aria-describedby="fish-name-hint"
                    />
                  </label>
                </div>
                <p className="fl-field-hint" id="fish-name-hint">
                  中文或英文填寫一項即可，儲存時會依相片自動建立魚種圖鑑。
                </p>
              </>
            )}

            {/* 3. Side-by-Side Length (cm) & Weight (kg) */}
            <div className="fl-field-row-2">
              <label className="fl-field">
                <span>體長 (cm)</span>
                <input
                  name="length"
                  defaultValue={record?.length ?? ""}
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="1000"
                  inputMode="decimal"
                  placeholder="34"
                />
              </label>
              <label className="fl-field">
                <span>重量 (kg)</span>
                <input
                  name="weightKg"
                  defaultValue={defaultWeightKg}
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="1000"
                  inputMode="decimal"
                  placeholder="0.85"
                />
              </label>
            </div>

            {/* 4. Date & Location */}
            <label className="fl-field">
              <span>日期</span>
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

            <LocationInput initial={locationSeed} />

            {/* 5. Optional Note */}
            <label className="fl-field">
              <span>備忘筆記（選填）</span>
              <textarea
                name="note"
                rows={2}
                defaultValue={record?.note || ""}
                maxLength={4000}
                placeholder="防波堤，黃昏漲潮時用生蝦釣得。"
              />
            </label>

            {/* Collapsible Optional Period & Gear Snapshot */}
            <details
              className="fl-optional-details"
              open={Boolean(
                record?.rod ||
                  record?.reel ||
                  record?.line ||
                  record?.leaderLine ||
                  record?.lure,
              )}
            >
              <summary>
                <span>時段與釣具快照（選填）</span>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className="fl-optional-body">
                <div className="fl-period-row" role="radiogroup" aria-label="時段">
                  {[
                    { value: "morning", label: "早上", Icon: Sun },
                    { value: "evening", label: "晚上", Icon: Moon },
                  ].map(({ value, label, Icon }) => (
                    <label key={value} className="fl-period-option">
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
                        <Icon size={14} aria-hidden="true" />
                        {label}
                      </span>
                    </label>
                  ))}
                </div>

                {data.gear && (
                  <button
                    type="button"
                    className="fl-apply-gear-btn"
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
                    套用常用釣具（{data.gear.name}）
                  </button>
                )}

                <div className="fl-field-row-2">
                  {[
                    ["rod", "釣竿"],
                    ["reel", "絞"],
                    ["line", "主線"],
                    ["leaderLine", "子線"],
                  ].map(([name, label]) => (
                    <label key={name} className="fl-field">
                      <span>{label}</span>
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
                </div>

                <label className="fl-field">
                  <span>魚餌／路亞</span>
                  <input
                    name="lure"
                    maxLength={160}
                    value={setup.lure}
                    onChange={(e) => {
                      setSetup((prev) => ({ ...prev, lure: e.target.value }));
                      setGearName("");
                    }}
                  />
                </label>
              </div>
            </details>
          </fieldset>
        </div>

        {error && (
          <p className="fl-dialog-error" role="alert">
            {error}
          </p>
        )}

        {/* Full-Width Solid Primary Submit Button (Prototype 02) */}
        <footer className="fl-dialog-submit-bar">
          <button
            type="submit"
            className="fl-btn-primary-full"
            disabled={busy || preparing}
          >
            {busy
              ? "儲存中…"
              : preparing
                ? "處理相片中…"
                : record
                  ? "儲存修改"
                  : "儲存記錄"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
