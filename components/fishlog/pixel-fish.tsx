import type { CSSProperties } from "react";
import type { Species } from "@/data/types";

export default function PixelFish({
  species,
  className = "",
  showNameplate = false,
  size = "card",
}: {
  species: Species;
  className?: string;
  showNameplate?: boolean;
  size?: "card" | "hero";
}) {
  const transform = `scale(${species.pixelFacing === "right" ? -1 : 1}, ${species.pixelInverted ? -1 : 1})`;
  const label = species.chineseName || species.englishName;

  const visual =
    species.sprite !== undefined ? (
      <span
        aria-hidden="true"
        className={`fl-pixel fl-sprite ${className}`.trim()}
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
        className={`fl-pixel ${className}`.trim()}
        style={{ transform }}
        src={species.pixelImage}
        alt=""
        draggable={false}
      />
    );

  if (!showNameplate || !label) return visual;

  return (
    <span className={`fl-pin-badge fl-pin-${size}`}>
      <span className="fl-pin-fish">{visual}</span>
      <span className="fl-pin-plaque" aria-hidden="true">
        {label}
      </span>
    </span>
  );
}
