import type { StyleSpecification } from "maplibre-gl";
/** Retain labels and source attribution, with a Pokémon HGSS Town Map water/land palette (HeartGold parchment vs SoulSilver night). */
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
          paint: { ...paint, "background-color": dark ? "#162334" : "#F0EAD6" },
        } as typeof layer;
      if (layer.type === "fill") {
        const water = layer.id.includes("water");
        return {
          ...layer,
          paint: {
            ...paint,
            "fill-color": water
              ? dark
                ? "#1B3B52"
                : "#8EC6D6"
              : dark
                ? "#223147"
                : "#E6DEC4",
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
                ? "#336382"
                : "#5FA4B8"
              : dark
                ? "#324763"
                : "#CFC4A3",
          },
        } as typeof layer;
      if (layer.type === "symbol")
        return {
          ...layer,
          paint: {
            ...paint,
            "text-color": dark ? "#B8CCE3" : "#262B34",
            "text-halo-color": dark ? "#162334" : "#FBF9F0",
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
