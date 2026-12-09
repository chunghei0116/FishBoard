"use client";
import type { Species } from "@/data/types";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("未能讀取魚種圖檔"));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Composites a collectible die-cut hard enamel lapel pin PNG (1024x1024 transparent)
 * with a bold typewriter-font enamel nameplate hugging & overlapping the fish's belly.
 */
export async function renderEnamelPinBlob(species: Species): Promise<Blob> {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("無法初始化繪圖畫布");

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const img = await loadImage(species.pixelImage);

  // Draw the fish into an offscreen canvas first to measure exact opaque belly bounds
  const fishCanvas = document.createElement("canvas");
  fishCanvas.width = size;
  fishCanvas.height = size;
  const fctx = fishCanvas.getContext("2d");
  if (!fctx) throw new Error("無法初始化魚圖畫布");

  const flipX = species.pixelFacing === "right" ? -1 : 1;
  const flipY = species.pixelInverted ? -1 : 1;

  fctx.save();
  fctx.translate(size / 2, size * 0.45);
  fctx.scale(flipX, flipY);

  if (species.sprite !== undefined) {
    const sw = img.naturalWidth / 3;
    const sh = img.naturalHeight / 2;
    const sx = (species.sprite % 3) * sw;
    const sy = Math.floor(species.sprite / 3) * sh;
    const targetW = size * 0.78;
    const targetH = (sh / sw) * targetW;
    fctx.imageSmoothingEnabled = false;
    fctx.drawImage(img, sx, sy, sw, sh, -targetW / 2, -targetH / 2, targetW, targetH);
  } else {
    const scale = Math.min((size * 0.82) / img.naturalWidth, (size * 0.66) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    fctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  }
  fctx.restore();

  // Detect lowest opaque pixel Y (fish belly bottom edge) so plaque hugs & overlaps the belly
  let minY = size;
  let maxY = 0;
  try {
    const pixels = fctx.getImageData(0, 0, size, size).data;
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        if (pixels[(y * size + x) * 4 + 3] > 32) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } catch {
    minY = size * 0.2;
    maxY = size * 0.68;
  }
  if (maxY <= minY) {
    minY = size * 0.2;
    maxY = size * 0.68;
  }

  // Draw fish with cohesive lapel-pin shadow
  ctx.save();
  ctx.shadowColor = "rgba(17, 24, 39, 0.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 10;
  ctx.drawImage(fishCanvas, 0, 0);
  ctx.restore();

  // Measure bold typewriter label
  const label = (species.chineseName || species.englishName || "FISH").trim();
  const fontSize = label.length <= 4 ? 76 : label.length <= 7 ? 64 : 52;
  const fontStack = `900 ${fontSize}px "Courier Prime", "American Typewriter", "Noto Serif TC", "Songti TC", "Courier New", monospace`;
  ctx.font = fontStack;
  const textWidth = ctx.measureText(label).width;

  const padX = 56;
  const plaqueW = Math.min(size * 0.84, Math.max(240, textWidth + padX * 2));
  const plaqueH = Math.round(fontSize * 1.62);
  const plaqueX = (size - plaqueW) / 2;

  // Position plaque directly overlapping the lower belly (腩位)
  const fishHeight = maxY - minY;
  const overlap = Math.min(plaqueH * 0.48, fishHeight * 0.22);
  const plaqueY = Math.min(size - plaqueH - 28, Math.round(maxY - overlap));

  // Outer gunmetal lapel pin bezel + drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(17, 24, 39, 0.28)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 7;

  drawRoundedRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 24);
  const bgGrad = ctx.createLinearGradient(0, plaqueY, 0, plaqueY + plaqueH);
  bgGrad.addColorStop(0, "#FFFDF8");
  bgGrad.addColorStop(1, "#F1E9DA");
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = "#1E242D";
  ctx.stroke();
  ctx.restore();

  // Inner antique-brass enamel rim highlight
  ctx.save();
  drawRoundedRect(ctx, plaqueX + 9, plaqueY + 9, plaqueW - 18, plaqueH - 18, 16);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#C8A464";
  ctx.stroke();

  // Top glossy enamel highlight strip
  drawRoundedRect(ctx, plaqueX + 16, plaqueY + 14, plaqueW - 32, plaqueH * 0.28, 10);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fill();
  ctx.restore();

  // Bold typewriter stamped text
  ctx.save();
  ctx.font = fontStack;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fillText(label, size / 2, plaqueY + plaqueH / 2 + 3, plaqueW - 48);
  ctx.fillStyle = "#181C24";
  ctx.fillText(label, size / 2, plaqueY + plaqueH / 2, plaqueW - 48);
  ctx.restore();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("未能輸出襟章 PNG"))),
      "image/png",
    );
  });
}

export async function downloadEnamelPinPng(species: Species) {
  const blob = await renderEnamelPinBlob(species);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const name = (species.chineseName || species.englishName || species.id)
    .replace(/[\\/:*?"<>|]+/g, "")
    .trim();
  a.href = url;
  a.download = `${name || "fish"}-pin.png`;
  a.click();
  URL.revokeObjectURL(url);
}
