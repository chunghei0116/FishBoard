import type { StyleSpecification } from "maplibre-gl";
/** Retain labels and source attribution, with a restrained Harbor Mineral water/land palette. */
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
          paint: { ...paint, "background-color": dark ? "#0b1518" : "#f2f6f5" },
        } as typeof layer;
      if (layer.type === "fill") {
        const water = layer.id.includes("water");
        return {
          ...layer,
          paint: {
            ...paint,
            "fill-color": water
              ? dark
                ? "#13343b"
                : "#cde4e6"
              : dark
                ? "#142327"
                : "#e8efee",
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
                ? "#24525c"
                : "#9cc8cc"
              : dark
                ? "#233a40"
                : "#ffffff",
          },
        } as typeof layer;
      if (layer.type === "symbol")
        return {
          ...layer,
          paint: {
            ...paint,
            "text-color": dark ? "#8ea9ad" : "#4e686c",
            "text-halo-color": dark ? "#0b1518" : "#ffffff",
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
