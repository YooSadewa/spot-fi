import type { Map as MapLibreMap } from "maplibre-gl";

const ZAP_PATH = "M13 2 3 14h9l-1 8 10-12h-9l1-8z";
const WIFI_PATHS =
  '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>';

function buildPinSvg({
  fill,
  stroke,
  iconColor,
  size,
  kind,
}: {
  fill: string;
  stroke: string;
  iconColor: string;
  size: number;
  kind: "both" | "outlet" | "wifi" | "none";
}): string {
  const half = size / 2;
  const radius = half - 3;

  let innerIcon = "";
  if (kind === "outlet") {
    innerIcon = `<g transform="translate(${half - 8}, ${half - 8}) scale(0.67)" fill="none" stroke="${iconColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ZAP_PATH}"/></g>`;
  } else if (kind === "wifi") {
    innerIcon = `<g transform="translate(${half - 8}, ${half - 8}) scale(0.67)" fill="none" stroke="${iconColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${WIFI_PATHS}</g>`;
  } else if (kind === "both") {
    innerIcon = `<g transform="translate(${half - 8}, ${half - 8}) scale(0.67)" fill="none" stroke="${iconColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ZAP_PATH}"/></g><circle cx="${size - 9}" cy="9" r="3.5" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.5"/>`;
  } else {
    innerIcon = `<circle cx="${half}" cy="${half}" r="4" fill="${iconColor}"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${half}" cy="${half}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
    ${innerIcon}
  </svg>`;
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export const MAP_PIN_IDS = {
  both: "spot-pin-both",
  outlet: "spot-pin-outlet",
  wifi: "spot-pin-wifi",
  none: "spot-pin-none",
  selected: "spot-pin-selected",
} as const;

export async function registerMapPinImages(map: MapLibreMap): Promise<void> {
  const specs: Array<{ id: string; svg: string }> = [
    {
      id: MAP_PIN_IDS.both,
      svg: buildPinSvg({
        fill: "#FFFFFF",
        stroke: "#0F766E",
        iconColor: "#111111",
        size: 80,
        kind: "both",
      }),
    },
    {
      id: MAP_PIN_IDS.outlet,
      svg: buildPinSvg({
        fill: "#FFFFFF",
        stroke: "#E5E7EB",
        iconColor: "#374151",
        size: 80,
        kind: "outlet",
      }),
    },
    {
      id: MAP_PIN_IDS.wifi,
      svg: buildPinSvg({
        fill: "#FFFFFF",
        stroke: "#E5E7EB",
        iconColor: "#374151",
        size: 80,
        kind: "wifi",
      }),
    },
    {
      id: MAP_PIN_IDS.none,
      svg: buildPinSvg({
        fill: "#FFFFFF",
        stroke: "#E5E7EB",
        iconColor: "#9CA3AF",
        size: 76,
        kind: "none",
      }),
    },
    {
      id: MAP_PIN_IDS.selected,
      svg: buildPinSvg({
        fill: "#0F766E",
        stroke: "#FFFFFF",
        iconColor: "#FFFFFF",
        size: 96,
        kind: "outlet",
      }),
    },
  ];

  await Promise.all(
    specs.map(async ({ id, svg }) => {
      if (map.hasImage(id)) return;
      const img = await loadSvgImage(svg);
      if (!map.hasImage(id)) {
        map.addImage(id, img, { pixelRatio: 2 });
      }
    }),
  );
}
