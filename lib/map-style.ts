import type { StyleSpecification } from "maplibre-gl";
/** Retain labels and source attribution, with a restrained Sea-Breeze Minimal water/land palette. */
export function journalMapStyle(
  style: StyleSpecification,
  dark: boolean,
): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const paint = { ...layer.paint };
      if (layer.type === "background")
        return {
          ...layer,
          paint: { ...paint, "background-color": dark ? "#0f181c" : "#f6fafb" },
        } as typeof layer;
      if (layer.type === "fill") {
        const water = layer.id.includes("water");
        return {
          ...layer,
          paint: {
            ...paint,
            "fill-color": water
              ? dark
                ? "#162c34"
                : "#d8ecf2"
              : dark
                ? "#142127"
                : "#eff5f6",
          },
        } as typeof layer;
      }
      if (layer.type === "line")
        return {
          ...layer,
          paint: {
            ...paint,
            "line-color": layer.id.includes("water")
              ? dark
                ? "#264956"
                : "#b0d4df"
              : dark
                ? "#22363f"
                : "#ffffff",
          },
        } as typeof layer;
      if (layer.type === "symbol")
        return {
          ...layer,
          paint: {
            ...paint,
            "text-color": dark ? "#88a4af" : "#647d87",
            "text-halo-color": dark ? "#0f181c" : "#ffffff",
          },
        } as typeof layer;
      if (layer.type === "raster")
        return {
          ...layer,
          layout: { ...layer.layout, visibility: "none" },
        } as typeof layer;
      return layer;
    }),
  };
}
