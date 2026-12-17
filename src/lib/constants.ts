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

export const WIFI_LABELS: Record<Enums<"wifi_quality">, string> = {
  none: "Tidak ada",
  slow: "Lambat",
  ok: "Oke",
  fast: "Kencang",
};

export const REPORT_REASON_LABELS: Record<Enums<"report_reason">, string> = {
  wrong_info: "Info tidak sesuai",
  closed: "Tempat tutup",
  duplicate: "Duplikat",
  spam: "Spam",
  other: "Lainnya",
};
