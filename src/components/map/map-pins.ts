import type { Map as MapLibreMap } from "maplibre-gl";

export const MAP_PIN_IDS = {
  both: "spot-pin-both",
  outlet: "spot-pin-outlet",
  wifi: "spot-pin-wifi",
  none: "spot-pin-none",
  selected: "spot-pin-selected",
} as const;

const PIN_OUTLINE_SRC = "/images/pin-outline.png";
const PIN_SOLID_SRC = "/images/pin-solid.png";

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawOutletBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, bgColor: string) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  // Crisp lightning bolt inside the badge
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy - 6);
  ctx.lineTo(cx - 4.5, cy + 1);
  ctx.lineTo(cx - 0.5, cy + 1);
  ctx.lineTo(cx - 1.5, cy + 6);
  ctx.lineTo(cx + 4.5, cy - 1);
  ctx.lineTo(cx + 0.5, cy - 1);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();
}

function desaturateImageData(imageData: ImageData, alphaScale = 1): ImageData {
  const { data } = imageData;
  for (let i = 0; i < data.length; i += 4) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    data[i] = lum;
    data[i + 1] = lum;
    data[i + 2] = lum;
    if (alphaScale < 1) {
      data[i + 3] = Math.round(data[i + 3] * alphaScale);
    }
  }
  return imageData;
}

function renderPinImageData({
  baseImg,
  canvasWidth,
  canvasHeight,
  pinHeight,
  alpha = 1,
  grayscale = false,
  badgeColor,
  dropShadow = false,
}: {
  baseImg: HTMLImageElement;
  canvasWidth: number;
  canvasHeight: number;
  pinHeight: number;
  alpha?: number;
  grayscale?: boolean;
  badgeColor?: string;
  dropShadow?: boolean;
}): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable");
  }

  const aspect = baseImg.naturalWidth / baseImg.naturalHeight;
  const drawHeight = pinHeight;
  const drawWidth = Math.round(drawHeight * aspect);
  const drawX = Math.round((canvasWidth - drawWidth) / 2);
  const drawY = canvasHeight - drawHeight - 2;

  ctx.save();
  if (dropShadow) {
    ctx.shadowColor = "rgba(17, 17, 17, 0.25)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
  }
  ctx.drawImage(baseImg, drawX, drawY, drawWidth, drawHeight);
  ctx.restore();

  if (grayscale || alpha < 1) {
    const baseData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
    ctx.putImageData(desaturateImageData(baseData, alpha), 0, 0);
  }

  if (badgeColor) {
    drawOutletBadge(ctx, drawX + drawWidth - 6, drawY + 12, badgeColor);
  }

  return ctx.getImageData(0, 0, canvasWidth, canvasHeight);
}

/**
 * Registers custom pin images derived from the brand pin assets on the MapLibre instance.
 * All pins are rendered at 2x resolution (`pixelRatio: 2`) with bottom-aligned teardrop tips.
 */
export async function registerMapPinImages(map: MapLibreMap): Promise<void> {
  const [outlineImg, solidImg] = await Promise.all([
    loadHtmlImage(PIN_OUTLINE_SRC),
    loadHtmlImage(PIN_SOLID_SRC),
  ]);

  const specs: Array<{ id: string; data: ImageData }> = [
    {
      id: MAP_PIN_IDS.both,
      data: renderPinImageData({
        baseImg: outlineImg,
        canvasWidth: 88,
        canvasHeight: 96,
        pinHeight: 86,
        badgeColor: "#0F766E",
      }),
    },
    {
      id: MAP_PIN_IDS.wifi,
      data: renderPinImageData({
        baseImg: outlineImg,
        canvasWidth: 84,
        canvasHeight: 92,
        pinHeight: 84,
      }),
    },
    {
      id: MAP_PIN_IDS.outlet,
      data: renderPinImageData({
        baseImg: outlineImg,
        canvasWidth: 88,
        canvasHeight: 96,
        pinHeight: 84,
        grayscale: true,
        badgeColor: "#374151",
      }),
    },
    {
      id: MAP_PIN_IDS.none,
      data: renderPinImageData({
        baseImg: outlineImg,
        canvasWidth: 76,
        canvasHeight: 84,
        pinHeight: 76,
        alpha: 0.65,
        grayscale: true,
      }),
    },
    {
      id: MAP_PIN_IDS.selected,
      data: renderPinImageData({
        baseImg: solidImg,
        canvasWidth: 98,
        canvasHeight: 116,
        pinHeight: 108,
        dropShadow: true,
      }),
    },
  ];

  for (const { id, data } of specs) {
    if (!map.hasImage(id)) {
      map.addImage(id, data, { pixelRatio: 2 });
    }
  }
}
