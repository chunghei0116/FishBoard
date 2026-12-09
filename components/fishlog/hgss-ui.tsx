"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Catch, Species } from "@/data/types";

/* ============================================================================
   HGSS Base UI Components
   - RetroCard: NDS Double-Bordered Dialogue Box
   - HgssButton: 3D Tactile Touch Button with active press feedback
   - TypeBadge: Pokémon Attribute / Habitat Tag
   - HpProgressBar: HP / EXP / Tide Bar with automatic green/yellow/red color
   - computeTrainerStats: Derives RPG Lv.XX, EXP, PB & Top Spot from catches
   ============================================================================ */

export type HgssVariant = "default" | "gold" | "silver" | "ocean";

export function RetroCard({
  children,
  title,
  badge,
  variant = "default",
  showCaret = false,
  className = "",
}: {
  children: ReactNode;
  title?: ReactNode;
  badge?: ReactNode;
  variant?: HgssVariant;
  showCaret?: boolean;
  className?: string;
}) {
  const variantClass = variant === "default" ? "" : ` is-${variant}`;
  return (
    <div className={`hgss-card${variantClass}${className ? ` ${className}` : ""}`}>
      {title && (
        <div className={`hgss-card-titlebar${variant === "gold" ? " is-gold" : ""}`}>
          <span>{title}</span>
          {badge}
        </div>
      )}
      {children}
      {showCaret && (
        <span className="hgss-caret hgss-card-caret" aria-hidden="true">
          ▼
        </span>
      )}
    </div>
  );
}

export type HgssButtonVariant = "gold" | "silver" | "ocean" | "parchment" | "danger";

export function HgssButton({
  children,
  variant = "gold",
  size = "md",
  href,
  className = "",
  type = "button",
  disabled,
  onClick,
  ariaLabel,
}: {
  children: ReactNode;
  variant?: HgssButtonVariant;
  size?: "sm" | "md";
  href?: string;
  className?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const classes = `hgss-btn hgss-btn-${variant}${size === "sm" ? " hgss-btn-sm" : ""}${className ? ` ${className}` : ""}`;
  if (href) {
    return (
      <Link href={href} className={classes} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

export type TypeBadgeTone =
  | "water"
  | "reef"
  | "night"
  | "morning"
  | "gold"
  | "silver"
  | "grass"
  | "danger";

export function TypeBadge({
  children,
  tone = "water",
  className = "",
}: {
  children: ReactNode;
  tone?: TypeBadgeTone;
  className?: string;
}) {
  return (
    <span className={`hgss-badge hgss-badge-${tone}${className ? ` ${className}` : ""}`}>
      {children}
    </span>
  );
}

export function HpProgressBar({
  value,
  max = 100,
  tag = "HP",
  label,
  valueText,
  tone = "auto",
  ariaLabel,
}: {
  value: number;
  max?: number;
  tag?: string;
  label?: string;
  valueText?: string;
  tone?: "auto" | "green" | "yellow" | "red" | "ocean" | "gold";
  ariaLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, max > 0 ? Math.round((value / max) * 100) : 0));
  const resolvedTone =
    tone === "auto"
      ? pct >= 55
        ? "green"
        : pct >= 25
          ? "yellow"
          : "red"
      : tone;

  return (
    <div className="hgss-hp-wrap">
      {(label || valueText) && (
        <div className="hgss-hp-head">
          <span>{label}</span>
          {valueText && <strong>{valueText}</strong>}
        </div>
      )}
      <div
        className="hgss-hp-shell"
        role="progressbar"
        aria-label={ariaLabel || label || tag}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span className="hgss-hp-tag">{tag}</span>
        <div className="hgss-hp-track">
          <div
            className={`hgss-hp-fill is-${resolvedTone}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function computeTrainerStats(catches: Catch[], species: Species[]) {
  const speciesSet = new Set(catches.map((c) => c.speciesId));
  const speciesCount = speciesSet.size;
  const totalCatches = catches.length;
  const bestLength = catches.reduce((max, c) => Math.max(max, c.length ?? 0), 0);

  const spotCounts = new Map<string, number>();
  for (const c of catches) {
    const loc = c.location?.trim();
    if (loc) spotCounts.set(loc, (spotCounts.get(loc) || 0) + 1);
  }
  const topSpot =
    [...spotCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "待探索水域";

  const expTotal = totalCatches * 100 + speciesCount * 150;
  const level = Math.min(99, Math.max(1, Math.floor(expTotal / 250) + 1));
  const expInLevel = expTotal % 250;
  const expPct = Math.round((expInLevel / 250) * 100);

  const rankTitle =
    level >= 25
      ? "城都釣神"
      : level >= 15
        ? "資深磯釣手"
        : level >= 8
          ? "海灣達人"
          : level >= 3
            ? "海岸冒險家"
            : "新手釣手";

  return {
    totalCatches,
    speciesCount,
    catalogTotal: Math.max(species.length, speciesCount),
    bestLength,
    topSpot,
    level,
    expInLevel,
    expNext: 250,
    expPct,
    rankTitle,
  };
}
