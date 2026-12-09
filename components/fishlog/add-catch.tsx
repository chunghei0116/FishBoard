"use client";
import { useLoading } from "./loading-dialog";
import { useEffect, useRef, useState } from "react";
import { useContentNavigation as useRouter } from "./content-navigation";
import {
  Camera,
  LoaderCircle,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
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
import type {
  FishBackSide,
  FishHeadDirection,
  FishIdentifyCandidate,
  FishIdentifyResult,
} from "@/lib/fish-identify";

function dataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("圖片讀取失敗"));
    reader.readAsDataURL(file);
  });
}

async function resizeForAi(
  file: File,
  maxSide: number,
  mime: "image/png" | "image/jpeg",
  filename: string,
  orientation?: {
    headDirection?: FishHeadDirection | null;
    backSide?: FishBackSide | null;
  },
) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const sw = Math.max(1, Math.floor(image.width * scale));
  const sh = Math.max(1, Math.floor(image.height * scale));
  const head = orientation?.headDirection ?? null;
  const back = orientation?.backSide ?? null;
  const isVertical = head === "up" || head === "down";

  const canvas = document.createElement("canvas");
  canvas.width = isVertical ? sh : sw;
  canvas.height = isVertical ? sw : sh;
  const context = canvas.getContext("2d");
  if (!context) {
    image.close();
    throw Error("未能準備 AI 參考相片");
  }

  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  if (head === "up") {
    if (back === "left") context.scale(1, -1);
    context.rotate(-Math.PI / 2);
  } else if (head === "down") {
    if (back === "right") context.scale(1, -1);
    context.rotate(Math.PI / 2);
  } else {
    const flipX = head === "right" ? -1 : 1;
    const flipY = back === "bottom" ? -1 : 1;
    if (flipX !== 1 || flipY !== 1) context.scale(flipX, flipY);
  }
  context.drawImage(image, -sw / 2, -sh / 2, sw, sh);
  context.restore();
  image.close();

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("未能縮小參考相片"))),
      mime,
      mime === "image/jpeg" ? 0.9 : undefined,
    ),
  );
  return new File([blob], filename, { type: mime });
}

const CONFIDENCE_LABEL: Record<FishIdentifyResult["confidence"], string> = {
  high: "高把握度",
  medium: "中把握度",
  low: "供參考",
};

const PIXEL_SPARKS = [
  { x: -96, y: -76, color: "#38BDF8", size: 8, delay: 0 },
  { x: 98, y: -72, color: "#FACC15", size: 8, delay: 0.04 },
  { x: -112, y: -8, color: "#FFFFFF", size: 6, delay: 0.08 },
  { x: 114, y: -12, color: "#34D399", size: 6, delay: 0.06 },
  { x: -82, y: 66, color: "#FACC15", size: 8, delay: 0.1 },
  { x: 86, y: 62, color: "#38BDF8", size: 8, delay: 0.05 },
  { x: -34, y: -102, color: "#FB7185", size: 6, delay: 0.03 },
  { x: 38, y: -98, color: "#38BDF8", size: 6, delay: 0.09 },
  { x: -56, y: -52, color: "#FDE047", size: 6, delay: 0.12 },
  { x: 60, y: -48, color: "#7DD3FC", size: 6, delay: 0.07 },
  { x: 0, y: -112, color: "#FFFFFF", size: 8, delay: 0.02 },
  { x: 0, y: 78, color: "#34D399", size: 6, delay: 0.11 },
] as const;

function PixelCollectorBox({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 40 36"
      className={`fl-px-box-svg${open ? " is-open" : " is-closed"}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Box Lid (open vs snapped shut) */}
      {open ? (
        <g className="fl-px-box-lid">
          <rect x="4" y="2" width="32" height="10" fill="#18202C" />
          <rect x="6" y="4" width="28" height="6" fill="#4E7399" />
          <rect x="6" y="4" width="28" height="2" fill="#8BB2D9" />
          <rect x="17" y="6" width="6" height="3" fill="#FACC15" />
          <rect x="18" y="7" width="4" height="1" fill="#FEF08A" />
        </g>
      ) : (
        <g className="fl-px-box-lid">
          <rect x="3" y="10" width="34" height="9" fill="#18202C" />
          <rect x="5" y="12" width="30" height="5" fill="#4E7399" />
          <rect x="5" y="12" width="30" height="2" fill="#8BB2D9" />
          {/* Golden Clasp */}
          <rect x="16" y="14" width="8" height="7" fill="#18202C" />
          <rect x="17" y="15" width="6" height="5" fill="#FACC15" />
          <rect x="18" y="16" width="4" height="2" fill="#FEF08A" />
        </g>
      )}

      {/* Open Box Dark Interior Cavity */}
      {open && (
        <>
          <rect x="5" y="12" width="30" height="5" fill="#18202C" />
          <rect x="7" y="13" width="26" height="3" fill="#0F172A" />
        </>
      )}

      {/* Box Body */}
      <rect x="4" y="16" width="32" height="17" fill="#18202C" />
      <rect x="6" y="18" width="28" height="13" fill="#3B5C7E" />
      <rect x="6" y="18" width="28" height="2" fill="#638AB2" />
      <rect x="6" y="29" width="28" height="2" fill="#27405A" />

      {/* Pixel Metal Corner Brackets */}
      <rect x="6" y="18" width="3" height="3" fill="#CBD5E1" />
      <rect x="31" y="18" width="3" height="3" fill="#CBD5E1" />
      <rect x="6" y="28" width="3" height="3" fill="#94A3B8" />
      <rect x="31" y="28" width="3" height="3" fill="#94A3B8" />

      {/* Pixel Fish Emblem on Front */}
      <rect x="15" y="23" width="8" height="4" fill="#7DD3FC" />
      <rect x="23" y="22" width="2" height="6" fill="#38BDF8" />
      <rect x="16" y="24" width="1" height="1" fill="#18202C" />

      {/* Closed Sparkle Stars */}
      {!open && (
        <>
          <rect x="1" y="6" width="2" height="2" fill="#FACC15" />
          <rect x="37" y="6" width="2" height="2" fill="#38BDF8" />
          <rect x="19" y="3" width="2" height="4" fill="#FEF08A" />
          <rect x="18" y="4" width="4" height="2" fill="#FEF08A" />
        </>
      )}
    </svg>
  );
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

  // New catches start with Photo Upload Entry -> AI Identify -> Prefilled Editable Form
  const [stage, setStage] = useState<"photo" | "form">(
    record ? "form" : "photo",
  );
  const [speciesId, setSpeciesId] = useState(
    record?.speciesId || data.species[0]?.id || "new",
  );
  const [chineseName, setChineseName] = useState("");
  const [englishName, setEnglishName] = useState("");
  const [scientificName, setScientificName] = useState("");
  const [lengthInput, setLengthInput] = useState(
    record?.length !== undefined ? String(record.length) : "",
  );
  const [weightKgInput, setWeightKgInput] = useState(
    record?.weight !== undefined && record.weight > 0
      ? String(Number((record.weight / 1000).toFixed(2)))
      : "",
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [aiResult, setAiResult] = useState<FishIdentifyResult | null>(null);
  const [aiError, setAiError] = useState("");
  const [pixelReveal, setPixelReveal] = useState<{
    catchId: string;
    pixelUrl: string;
    fishName: string;
    phase: "burst" | "drop" | "stored";
  } | null>(null);
  const [period, setPeriod] = useState<"morning" | "evening" | "">(
    record?.period || "",
  );
  const [error, setError] = useState("");

  const request = useRef<string | null>(null);
  const submitting = useRef(false);
  const identifyEpoch = useRef(0);
  const userTouched = useRef({ species: false, length: false, weight: false });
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
    const epoch = identifyEpoch;
    const previous = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      selection.current++;
      epoch.current++;
      element?.close();
      document.body.style.overflow = previous;
    };
  }, []);

  // Drive the 3-act pixel fish burst -> drop into collector box -> sealed animation
  useEffect(() => {
    if (!pixelReveal) return;
    if (pixelReveal.phase === "burst") {
      const t = setTimeout(() => {
        setPixelReveal((prev) => (prev ? { ...prev, phase: "drop" } : null));
      }, 1150);
      return () => clearTimeout(t);
    }
    if (pixelReveal.phase === "drop") {
      const t = setTimeout(() => {
        setPixelReveal((prev) => (prev ? { ...prev, phase: "stored" } : null));
      }, 750);
      return () => clearTimeout(t);
    }
  }, [pixelReveal]);

  function finishPixelReveal() {
    if (!pixelReveal) return;
    const targetId = pixelReveal.catchId;
    setPixelReveal(null);
    dismissAfterSave();
    router.push(`/catches/${targetId}`);
  }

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

  function applyCandidate(candidate: {
    chineseName: string;
    englishName: string;
    scientificName: string;
    matchedSpeciesId: string | null;
  }) {
    const matched =
      candidate.matchedSpeciesId &&
      data.species.some((s) => s.id === candidate.matchedSpeciesId)
        ? candidate.matchedSpeciesId
        : null;
    if (matched) {
      setSpeciesId(matched);
      setChineseName("");
      setEnglishName("");
      setScientificName("");
    } else {
      setSpeciesId("new");
      setChineseName(candidate.chineseName);
      setEnglishName(candidate.englishName);
      setScientificName(candidate.scientificName);
    }
  }

  async function runIdentify(sourcePhoto: File) {
    const current = ++identifyEpoch.current;
    setAiError("");
    setAiResult(null);
    if (demo || !user || config?.identificationReady === false) return;

    setIdentifying(true);
    try {
      const payloadPhoto =
        typeof createImageBitmap === "function"
          ? await resizeForAi(sourcePhoto, 1024, "image/jpeg", "identify.jpg").catch(
              () => sourcePhoto,
            )
          : sourcePhoto;
      const body = new FormData();
      body.set("photo", payloadPhoto);
      const res = await fetch("/api/fishlog/identify", {
        method: "POST",
        body,
      });
      const json = (await res.json()) as FishIdentifyResult & {
        error?: string;
      };
      if (identifyEpoch.current !== current) return;
      if (!res.ok) throw Error(json.error || "未能自動辨識魚種");

      setAiResult(json);

      // Prefill form fields smoothly without clobbering fields user already edited
      if (json.isFish) {
        if (!userTouched.current.species) {
          applyCandidate({
            chineseName: json.chineseName,
            englishName: json.englishName,
            scientificName: json.scientificName,
            matchedSpeciesId: json.matchedSpeciesId,
          });
        }
        if (
          !userTouched.current.length &&
          json.estimatedLengthCm !== null &&
          json.estimatedLengthCm > 0
        ) {
          setLengthInput(String(json.estimatedLengthCm));
        }
        if (
          !userTouched.current.weight &&
          json.estimatedWeightKg !== null &&
          json.estimatedWeightKg > 0
        ) {
          setWeightKgInput(String(json.estimatedWeightKg));
        }
      }
    } catch (e) {
      if (identifyEpoch.current === current) {
        setAiError((e as Error).message || "未能自動辨識，請手動選擇魚種");
      }
    } finally {
      if (identifyEpoch.current === current) setIdentifying(false);
    }
  }

  async function choose(file: File | undefined) {
    const selection = ++photoSelection.current;
    request.current = null;
    setError("");
    setAiError("");
    setAiResult(null);
    if (!file) return;
    setPreparing(true);
    try {
      const optimized = await preparePhoto(file);
      const nextPreview = await dataURL(optimized);
      if (photoSelection.current !== selection) return;
      setPhoto(optimized);
      setPreview(nextPreview);
      // Reset species touched flag when uploading a new fish photo so AI can prefill it
      userTouched.current.species = false;
      setStage("form");
      void runIdentify(optimized);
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

      raw.gearName = record?.gearName || undefined;
      if (record?.gearName) form.set("gearName", record.gearName);
      else form.delete("gearName");
      raw.speciesId = nextSpeciesId;
      if (record?.time) raw.time = record.time;

      for (const key of ["length", "latitude", "longitude"]) {
        const value = form.get(key);
        if (value !== null && value !== "") raw[key] = Number(value);
      }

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
      if (isNew && scientificName.trim()) {
        form.set("scientificName", scientificName.trim());
      }
      if (photo) form.set("photo", photo);
      else form.delete("photo");
      if (isNew && photo) {
        form.set(
          "reference",
          await resizeForAi(photo, 511, "image/png", "reference.png", {
            headDirection: aiResult?.headDirection,
            backSide: aiResult?.backSide,
          }),
        );
      }
      const r = await fetch("/api/fishlog", { method: "POST", body: form });
      const response = (await r.json()) as { id: string; error?: string };
      if (!r.ok) throw Error(response.error || "未能儲存，請再試");
      await refresh();
      if (isNew) {
        const displayName =
          chineseName.trim() || englishName.trim() || "新魚種";
        setPixelReveal({
          catchId: response.id,
          pixelUrl: `/api/media/${response.id}?kind=pixel`,
          fishName: displayName,
          phase: "burst",
        });
        return;
      }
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
  const matchedSpeciesObj =
    aiResult?.matchedSpeciesId
      ? data.species.find((s) => s.id === aiResult.matchedSpeciesId)
      : undefined;

  function isCandidateActive(c: FishIdentifyCandidate) {
    if (c.matchedSpeciesId) return speciesId === c.matchedSpeciesId;
    return (
      speciesId === "new" &&
      chineseName === c.chineseName &&
      englishName === c.englishName
    );
  }

  return (
    <dialog
      ref={dialog}
      className="fl-catch-dialog"
      aria-labelledby="add-catch-title"
      onCancel={(event) => {
        event.preventDefault();
        if (pixelReveal) {
          finishPixelReveal();
          return;
        }
        if (identifying) {
          identifyEpoch.current++;
          setIdentifying(false);
          return;
        }
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      {/* Top Bar */}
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
        {stage === "photo" ? (
          <button
            type="button"
            className="fl-nav-text-btn is-right"
            disabled={preparing}
            onClick={() => setStage("form")}
          >
            略過
          </button>
        ) : (
          <button
            type="button"
            className="fl-nav-text-btn is-right"
            disabled={busy || preparing}
            onClick={() => formRef.current?.requestSubmit()}
          >
            儲存
          </button>
        )}
      </header>

      {/* STAGE 1: Photo-Upload First Entry (New Catch) */}
      {stage === "photo" && !record ? (
        <div className="fl-photo-entry">
          <label className="fl-photo-entry-card">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={preparing}
              onChange={(event) => void choose(event.target.files?.[0])}
            />
            <span className="fl-photo-entry-icon" aria-hidden="true">
              {preparing ? (
                <LoaderCircle size={28} className="fl-place-spinner" />
              ) : (
                <Camera size={28} strokeWidth={1.8} />
              )}
            </span>
            <strong>{preparing ? "正在讀取相片…" : "拍照或上載魚相"}</strong>
            <span>上載後由 AI 自動辨識魚種並預填記錄表單，你可隨時修改再儲存。</span>
            <span className="fl-photo-entry-cta">選擇相片</span>
          </label>

          {error && (
            <p className="fl-dialog-error w-full m-0" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            className="fl-skip-photo-btn"
            disabled={preparing}
            onClick={() => setStage("form")}
          >
            暫時唔上載相片，直接手動填寫
          </button>
        </div>
      ) : (
        /* STAGE 2: AI-Prefilled Editable Single-Page Record Form */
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
                    required={isNew && !photo}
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

              {/* AI Fish Identification Status / Result & Candidate Quick-Picks */}
              {!record && photo && (identifying || aiResult || aiError) && (
                <div className="fl-ai-card" role="status" aria-live="polite">
                  {identifying ? (
                    <div className="fl-ai-loading-row">
                      <LoaderCircle
                        size={15}
                        className="fl-place-spinner"
                        aria-hidden="true"
                      />
                      <span>AI 正在辨識魚種並預填表單，你可同時輸入體長與地點…</span>
                    </div>
                  ) : aiError ? (
                    <div className="fl-ai-error-row">
                      <span>{aiError}</span>
                      <button
                        type="button"
                        className="fl-ai-retry-btn"
                        onClick={() => void runIdentify(photo)}
                      >
                        <RefreshCw size={13} aria-hidden="true" />
                        <span>重試</span>
                      </button>
                    </div>
                  ) : aiResult && aiResult.isFish ? (
                    <div className="fl-ai-result">
                      <div className="fl-ai-result-head">
                        <span className="fl-ai-tag">
                          <Sparkles size={12} aria-hidden="true" />
                          <span>AI 已預填</span>
                        </span>
                        <span className="fl-ai-confidence">
                          {CONFIDENCE_LABEL[aiResult.confidence]}
                        </span>
                      </div>
                      <p className="fl-ai-summary">
                        <strong>
                          {matchedSpeciesObj
                            ? `已對應圖鑑：${speciesName(matchedSpeciesObj)}`
                            : aiResult.chineseName || aiResult.englishName}
                        </strong>
                        {aiResult.scientificName && (
                          <em>{aiResult.scientificName}</em>
                        )}
                      </p>
                      {aiResult.notes && (
                        <p className="fl-ai-note">{aiResult.notes}</p>
                      )}
                      {aiResult.candidates.length > 1 && (
                        <div
                          className="fl-ai-candidates"
                          role="group"
                          aria-label="其他相近魚種候選"
                        >
                          {aiResult.candidates.map((cand) => {
                            const active = isCandidateActive(cand);
                            return (
                              <button
                                key={`${cand.chineseName}-${cand.englishName}`}
                                type="button"
                                className={`fl-ai-cand-chip${active ? " is-active" : ""}`}
                                aria-pressed={active}
                                onClick={() => {
                                  userTouched.current.species = true;
                                  applyCandidate(cand);
                                }}
                              >
                                {cand.chineseName || cand.englishName}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : aiResult && !aiResult.isFish ? (
                    <div className="fl-ai-error-row">
                      <span>相片中未清楚偵測到魚類，請手動選擇或輸入魚種。</span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* 2. Species Selection */}
              <label className="fl-field">
                <span>魚種名稱</span>
                <select
                  value={speciesId}
                  onChange={(event) => {
                    userTouched.current.species = true;
                    setSpeciesId(event.target.value);
                  }}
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
                        value={chineseName}
                        onChange={(e) => {
                          userTouched.current.species = true;
                          setChineseName(e.target.value);
                        }}
                        placeholder="例如：細鱗"
                        aria-describedby="fish-name-hint"
                      />
                    </label>
                    <label className="fl-field">
                      <span>英文魚名</span>
                      <input
                        name="englishName"
                        maxLength={100}
                        value={englishName}
                        onChange={(e) => {
                          userTouched.current.species = true;
                          setEnglishName(e.target.value);
                        }}
                        placeholder="選填"
                        aria-describedby="fish-name-hint"
                      />
                    </label>
                  </div>
                  <label className="fl-field">
                    <span>學名（選填）</span>
                    <input
                      name="scientificName"
                      maxLength={120}
                      value={scientificName}
                      onChange={(e) => setScientificName(e.target.value)}
                      placeholder="例如：Diagramma pictum"
                    />
                  </label>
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
                    value={lengthInput}
                    onChange={(e) => {
                      userTouched.current.length = true;
                      setLengthInput(e.target.value);
                    }}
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
                    value={weightKgInput}
                    onChange={(e) => {
                      userTouched.current.weight = true;
                      setWeightKgInput(e.target.value);
                    }}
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

              {/* 5. Optional Period & Note (Gear/bait recorded in remarks) */}
              <div className="fl-field">
                <span>時段（選填）</span>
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
              </div>

              <label className="fl-field">
                <span>備忘筆記（選填）</span>
                <textarea
                  name="note"
                  rows={3}
                  defaultValue={record?.note || ""}
                  maxLength={4000}
                  placeholder="防波堤，黃昏漲潮時用生蝦、1.5號磯竿釣得。"
                />
              </label>

              {/* Preserve legacy gear fields quietly when editing older records */}
              {record?.rod && <input type="hidden" name="rod" value={record.rod} />}
              {record?.reel && <input type="hidden" name="reel" value={record.reel} />}
              {record?.line && <input type="hidden" name="line" value={record.line} />}
              {record?.leaderLine && (
                <input type="hidden" name="leaderLine" value={record.leaderLine} />
              )}
              {record?.lure && <input type="hidden" name="lure" value={record.lure} />}
            </fieldset>
          </div>

          {error && (
            <p className="fl-dialog-error" role="alert">
              {error}
            </p>
          )}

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
      )}

      {/* Full-Screen Animated AI Fish Identification Overlay */}
      {identifying && (
        <div
          className="fl-ai-fullscreen"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="fl-ai-scan-wrap">
            <span className="fl-ai-pulse-ring" aria-hidden="true" />
            <div className="fl-ai-scan-frame">
              {preview ? (
                <img src={preview} alt="正在辨識的魚相" />
              ) : (
                <Camera size={32} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span className="fl-ai-scan-beam" aria-hidden="true" />
            </div>
          </div>

          <div className="fl-ai-fullscreen-copy">
            <span className="fl-ai-tag">
              <Sparkles size={12} aria-hidden="true" />
              <span>香港魚種 AI 辨識</span>
            </span>
            <h3>正在分析相片中的魚種…</h3>
            <p>正比對魚鰭顏色、斑紋與香港海域常見品種，完成後自動預填表單</p>
            <div className="fl-ai-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </div>

          <button
            type="button"
            className="fl-ai-cancel-btn"
            onClick={() => {
              identifyEpoch.current++;
              setIdentifying(false);
            }}
          >
            略過辨識，直接手動填寫
          </button>
        </div>
      )}

      {/* Full-Screen Pixel Art Burst -> Collect Into Box Celebration Animation */}
      {pixelReveal && (
        <div
          className={`fl-px-reveal is-${pixelReveal.phase}`}
          role="status"
          aria-live="polite"
        >
          <span className="fl-px-badge-tag">
            {pixelReveal.phase === "stored"
              ? "COLLECTED +1"
              : "NEW PIXEL FISH!"}
          </span>

          <div className="fl-px-stage">
            {/* Radial Pixel Burst Confetti / Sparks */}
            <div className="fl-px-sparks" aria-hidden="true">
              {PIXEL_SPARKS.map((spark, index) => (
                <span
                  key={index}
                  className="fl-px-spark"
                  style={
                    {
                      "--sx": `${spark.x}px`,
                      "--sy": `${spark.y}px`,
                      "--sc": spark.color,
                      "--ss": `${spark.size}px`,
                      "--sd": `${spark.delay}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* Freshly Generated Pixel Fish bursting out then diving into the box */}
            <div className="fl-px-fish-wrap">
              <img
                src={pixelReveal.pixelUrl}
                alt={pixelReveal.fishName}
                className="fl-px-fish-img"
              />
            </div>

            {/* Pixel Collector Box catching & sealing the new fish */}
            <div className="fl-px-box-wrap">
              <PixelCollectorBox open={pixelReveal.phase !== "stored"} />
            </div>
          </div>

          <div className="fl-px-copy">
            <h3>{pixelReveal.fishName}</h3>
            <p>
              {pixelReveal.phase === "burst"
                ? "像素魚生成完成！"
                : pixelReveal.phase === "drop"
                  ? "正在收入圖鑑收藏箱…"
                  : "已成功收藏入你的魚種圖鑑！"}
            </p>
          </div>

          {pixelReveal.phase === "stored" ? (
            <button
              type="button"
              className="fl-px-done-btn"
              onClick={finishPixelReveal}
            >
              查看漁獲詳情
            </button>
          ) : (
            <button
              type="button"
              className="fl-ai-cancel-btn"
              onClick={finishPixelReveal}
            >
              略過動畫
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
