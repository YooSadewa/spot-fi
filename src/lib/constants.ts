import type { Enums } from "@/types/database";

export const APP_TEXT = {
  brandName: "Spot-Fi",
  brandTagline: "Peta spot nugas & WFC dengan info colokan dan Wifi.",
  addSpot: "Tambah spot",
  loginTitle: "Login dulu yuk",
  loginSubtitle: "Biar kontribusimu tercatat dan spot tetap akurat.",
  loginGoogle: "Lanjut dengan Google",
  loginReassurance: "Lihat peta tanpa login tetap bisa kok.",
  loginButton: "Masuk",
  logoutButton: "Keluar",
  adminLabel: "Admin",
  closeLabel: "Tutup",
  authErrorDefault: "Login gagal. Silakan coba lagi.",

  // Peta & penemuan (Fase 3)
  filterOutlet: "Ada colokan",
  filterWifi: "Ada wifi",
  locateMe: "Dekat saya",
  locatingMe: "Mencari lokasimu...",
  locationDenied: "Izin lokasi ditolak. Peta tetap di area default.",
  locationUnavailable: "Lokasi tidak tersedia saat ini.",
  emptyTitle: "Belum ada spot di area ini",
  emptySubtitle: "Jadi yang pertama nambahin?",
  viewDetail: "Lihat detail",
  mapLoading: "Memuat spot di area ini...",
  mapLoadError: "Gagal memuat data spot. Coba geser peta atau muat ulang.",
  retryLabel: "Coba lagi",
  zoomIn: "Perbesar peta",
  zoomOut: "Perkecil peta",
  spotCountLabel: (count: number) => `${count} spot di area ini`,
  outletAriaLabel: (level: number) => `Colokan level ${level} dari 4`,
  wifiAriaLabel: (level: number) => `Wifi level ${level} dari 4`,
  verifiedToday: "Diverifikasi hari ini",
  verifiedYesterday: "Diverifikasi kemarin",
  verifiedDaysAgo: (days: number) => `Diverifikasi ${days} hari lalu`,
  verifiedWeeksAgo: (weeks: number) => `Diverifikasi ${weeks} minggu lalu`,
  needsRecheck: "Perlu dicek ulang",
  neverVerified: "Belum diverifikasi",
} as const;

export const CATEGORY_LABELS: Record<Enums<"place_category">, string> = {
  cafe: "Kafe",
  library: "Perpustakaan",
  coworking: "Coworking",
  campus: "Kampus",
  restaurant: "Restoran",
  other: "Lainnya",
};

export const OUTLET_LABELS: Record<Enums<"outlet_level">, string> = {
  none: "Tidak ada",
  few: "Sedikit",
  enough: "Cukup",
  many: "Banyak",
};

export const OUTLET_LEVEL_STEPS: Record<Enums<"outlet_level">, number> = {
  none: 0,
  few: 1,
  enough: 3,
  many: 4,
};

export const WIFI_LABELS: Record<Enums<"wifi_quality">, string> = {
  none: "Tidak ada",
  slow: "Lambat",
  ok: "Oke",
  fast: "Kencang",
};

export const WIFI_QUALITY_STEPS: Record<Enums<"wifi_quality">, number> = {
  none: 0,
  slow: 1,
  ok: 3,
  fast: 4,
};

export const REPORT_REASON_LABELS: Record<Enums<"report_reason">, string> = {
  wrong_info: "Info tidak sesuai",
  closed: "Tempat tutup",
  duplicate: "Duplikat",
  spam: "Spam",
  other: "Lainnya",
};

// Free vector positron style fallback when NEXT_PUBLIC_MAP_STYLE_URL is not set
export const DEFAULT_MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

export const FALLBACK_CENTER: [number, number] = [104.03, 1.13]; // [lng, lat] Batam
export const FALLBACK_ZOOM = 12;

export function getDefaultMapView(): { lng: number; lat: number; zoom: number } {
  const rawCenter = process.env.NEXT_PUBLIC_DEFAULT_CENTER;
  const rawZoom = process.env.NEXT_PUBLIC_DEFAULT_ZOOM;

  let lng = FALLBACK_CENTER[0];
  let lat = FALLBACK_CENTER[1];

  if (rawCenter) {
    const parts = rawCenter.split(",").map((part) => Number(part.trim()));
    if (
      parts.length === 2 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1]) &&
      parts[0] >= -180 &&
      parts[0] <= 180 &&
      parts[1] >= -90 &&
      parts[1] <= 90
    ) {
      [lng, lat] = parts;
    }
  }

  const parsedZoom = rawZoom ? Number(rawZoom) : NaN;
  const zoom =
    Number.isFinite(parsedZoom) && parsedZoom >= 1 && parsedZoom <= 20 ? parsedZoom : FALLBACK_ZOOM;

  return { lng, lat, zoom };
}

export function getMapStyleUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
  return envUrl && envUrl.length > 0 ? envUrl : DEFAULT_MAP_STYLE_URL;
}
