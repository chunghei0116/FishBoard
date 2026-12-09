import type { CSSProperties } from "react";
import type { Species } from "@/data/types";

export default function PixelFish({
  species,
  className = "",
  showBadgeLabel = false,
  badgeLabel,
}: {
  species: Species;
  className?: string;
  showBadgeLabel?: boolean;
  badgeLabel?: string;
}) {
  const transform = `scale(${species.pixelFacing === "right" ? -1 : 1}, ${species.pixelInverted ? -1 : 1})`;
  const label = badgeLabel ?? (species.chineseName || species.englishName);

  const graphic =
    species.sprite !== undefined ? (
      <span
        aria-hidden="true"
        className={"fl-pixel fl-sprite " + className}
        style={
          {
            transform,
            "--sprite-x": `${(species.sprite % 3) * 50}%`,
            "--sprite-y": `${Math.floor(species.sprite / 3) * 100}%`,
            backgroundImage: `url(${species.pixelImage})`,
          } as CSSProperties
        }
      />
    ) : (
      <img
        className={`fl-pixel fl-enamel-pin ${className}`.trim()}
        style={{ transform }}
        src={species.pixelImage}
        alt=""
        draggable={false}
      />
    );

  if (!showBadgeLabel) return graphic;

  return (
    <figure className="fl-fish-pin-badge">
      <div className="fl-fish-pin-art">{graphic}</div>
      <figcaption className="fl-fish-pin-label">{label}</figcaption>
    </figure>
  );
}
