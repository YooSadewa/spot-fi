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

  // Pencarian & halaman detail tempat (Fase 4)
  searchPlaceholder: "Cari kafe atau tempat nugas...",
  searchAriaLabel: "Cari tempat berdasarkan nama",
  searchClearLabel: "Hapus pencarian",
  searchLoading: "Mencari tempat...",
  searchEmpty: "Tempat tidak ditemukan",
  searchError: "Gagal mencari tempat. Coba lagi.",
  backToMap: "Kembali ke peta",
  detailNotFoundTitle: "Tempat tidak ditemukan",
  detailNotFoundDescription: "Tempat yang kamu cari mungkin belum tersedia atau sudah tidak aktif.",
  detailOutletTitle: "Colokan listrik",
  detailWifiTitle: "Kualitas Wifi",
  detailWifiSpeed: (mbps: number) => `Kecepatan tercatat: ${mbps} Mbps`,
  detailAddressLabel: "Alamat",
  detailAddressEmpty: "Alamat belum dicantumkan",
  detailHoursLabel: "Jam buka",
  detailHoursEmpty: "Jam buka belum dicantumkan",
  detailCoordinatesLabel: "Koordinat",
  detailNotesLabel: "Catatan kontributor",
  detailVerificationTitle: "Status verifikasi",
  detailLastVerifiedLabel: "Terakhir diverifikasi",
  detailNeverVerifiedDate: "Belum pernah diverifikasi",
  detailConfirmationsLabel: "Konfirmasi 90 hari terakhir",
  detailConfirmationsCount: (count: number) =>
    count > 0
      ? `${count} konfirmasi "masih benar" (90 hari terakhir)`
      : "Belum ada konfirmasi dalam 90 hari terakhir",
  detailStaleNotice:
    "Informasi tempat ini sudah lebih dari 90 hari tidak diverifikasi ulang. Kondisi colokan atau wifi mungkin sudah berubah.",
  detailOpenGoogleMaps: "Buka di Google Maps",
  detailPendingBanner: "Tempat ini masih menunggu persetujuan admin.",
  detailRejectedBanner: "Tempat ini ditolak oleh admin.",

  // Tambah tempat (Fase 5)
  newPlaceTitle: "Tambah spot baru",
  newPlaceSubtitle: "Bagikan info colokan dan wifi biar teman lain terbantu.",
  newPlaceLocationLabel: "Titik lokasi di peta",
  newPlaceLocationHint: "Geser pin atau ketuk peta untuk menentukan titik lokasi.",
  newPlaceNameLabel: "Nama tempat",
  newPlaceNamePlaceholder: "Contoh: Kopi Ruang Batam Centre",
  newPlaceNameSearchHint: "Ketik nama tempat lalu pilih sugesti untuk mengarahkan pin di peta.",
  newPlaceSuggestionsAriaLabel: "Sugesti lokasi tempat",
  newPlaceGeocodeSearching: "Mencari lokasi di peta...",
  newPlaceGeocodeEmpty: "Lokasi belum ditemukan otomatis. Geser pin atau ketuk peta secara manual.",
  newPlacePinAutoMoved: (label: string) => `Pin diarahkan ke: ${label}`,
  newPlaceNearbyBadge: "Sekitar sini",
  newPlaceGoogleMapsLabel: "Atau tempel link Google Maps / koordinat (opsional)",
  newPlaceGoogleMapsPlaceholder: "Contoh: https://maps.app.goo.gl/... atau 1.13015, 104.04561",
  newPlaceGoogleMapsApply: "Arahkan pin",
  newPlaceGoogleMapsPinLabel: "titik Google Maps",
  newPlaceGoogleMapsError:
    "Link Google Maps tidak valid atau koordinatnya belum ditemukan. Coba salin ulang link atau koordinatnya.",
  newPlaceCategoryLabel: "Kategori",
  newPlaceOutletLabel: "Ketersediaan colokan",
  newPlaceWifiLabel: "Kualitas Wifi",
  newPlaceWifiSpeedLabel: "Kecepatan Wifi (Mbps, opsional)",
  newPlaceWifiSpeedPlaceholder: "Contoh: 50",
  newPlaceAddressLabel: "Alamat (opsional)",
  newPlaceAddressPlaceholder: "Contoh: Jl. Raja M. Tahir No. 12, Batam Kota",
  newPlaceHoursLabel: "Jam buka (opsional)",
  newPlaceHoursPlaceholder: "Contoh: 08:00 - 22:00",
  newPlaceNotesLabel: "Catatan tambahan (opsional)",
  newPlaceNotesPlaceholder: "Contoh: Colokan di sepanjang meja dinding, AC dingin.",
  newPlaceCheckingDuplicate: "Memeriksa tempat serupa...",
  newPlaceSubmitting: "Mengirim tempat...",
  newPlaceSubmit: "Kirim tempat",
  newPlaceDuplicateTitle: "Mirip dengan tempat yang sudah ada",
  newPlaceDuplicateSubtitle:
    "Kami menemukan tempat dengan nama mirip di sekitar titik ini. Pastikan bukan duplikat sebelum mengirim.",
  newPlaceDuplicateConfirm: "Tetap kirim tempat ini",
  newPlaceDuplicateEdit: "Periksa lagi",
  newPlaceSuccessTitle: "Terima kasih, tempatmu menunggu persetujuan admin.",
  newPlaceSuccessSubtitle:
    "Setelah disetujui admin, tempat ini akan langsung tampil di peta publik.",
  newPlaceSuccessViewDetail: "Lihat detail tempat",
  newPlaceSuccessAddAnother: "Tambah tempat lain",
  newPlaceUnauthenticatedError: "Silakan masuk terlebih dahulu untuk menambahkan tempat.",
  newPlaceRateLimitError:
    "Kamu sudah mencapai batas tambah tempat harian (maksimal 5 tempat per hari). Coba lagi besok ya.",
  newPlaceSubmitError: "Gagal menyimpan tempat. Silakan coba lagi.",

  // Konfirmasi & laporan (Fase 6)
  confirmSectionTitle: "Apakah informasi ini masih akurat?",
  confirmSectionSubtitle:
    "Bantu pengguna lain dengan mengonfirmasi atau memperbarui kondisi colokan dan Wifi terbaru.",
  confirmStillCorrect: "Masih benar",
  confirmChanged: "Sudah berubah",
  confirmSubmitting: "Menyimpan...",
  confirmUserStillCorrectStatus: "Kamu sudah mengonfirmasi kondisi tempat ini masih benar.",
  confirmUserChangedStatus: "Kamu sudah memperbarui kondisi tempat ini.",
  confirmUpdateHint: "Kirim ulang kapan saja jika kondisinya berubah lagi.",
  confirmChangedFormTitle: "Perbarui kondisi terbaru",
  confirmOutletFieldLabel: "Colokan saat ini",
  confirmWifiFieldLabel: "Wifi saat ini",
  confirmWifiSpeedLabel: "Kecepatan Wifi baru (Mbps, opsional)",
  confirmNoteLabel: "Catatan singkat (opsional)",
  confirmNotePlaceholder: "Contoh: Colokan di lantai 2 sekarang banyak yang rusak.",
  confirmSubmitUpdate: "Simpan perubahan",
  confirmCancelUpdate: "Batal",
  confirmSuccessStillCorrect: "Terima kasih! Konfirmasi masih benar tercatat.",
  confirmSuccessChanged: "Terima kasih! Kondisi terbaru tempat ini langsung diperbarui.",
  confirmSuccessPendingReview:
    "Terima kasih! Usulan perubahanmu tercatat dan menunggu konfirmasi pengguna lain atau persetujuan admin.",
  confirmRevisionWindowHint: (remainingMinutes: number) =>
    remainingMinutes <= 1
      ? "Kamu masih bisa merevisi konfirmasi ini kurang dari 1 menit lagi sebelum terkunci selama 30 hari."
      : `Kamu masih bisa merevisi konfirmasi ini sekitar ${remainingMinutes} menit lagi sebelum terkunci selama 30 hari.`,
  confirmCooldownStatus: (nextDate: string | null) =>
    nextDate
      ? `Masa revisi 15 menit sudah selesai. Kamu dapat memperbarui konfirmasi tempat ini lagi mulai ${nextDate}.`
      : "Konfirmasi untuk tempat ini hanya bisa dikirim 1 kali setiap 30 hari.",
  confirmCooldownError:
    "Masa revisi 15 menit sudah berakhir. Kamu dapat mengirim konfirmasi tempat ini lagi setelah jeda 30 hari.",
  confirmPendingChangesNotice: (count: number) =>
    count === 1
      ? "Ada 1 usulan perubahan kondisi dari pengguna yang menunggu konfirmasi pengguna lain atau peninjauan admin."
      : `Ada ${count} usulan perubahan kondisi dari pengguna yang menunggu konfirmasi pengguna lain atau peninjauan admin.`,
  confirmUserPendingStatus:
    "Usulan perubahanmu sedang menunggu konfirmasi pengguna lain atau admin.",
  confirmUnauthenticatedError: "Silakan masuk terlebih dahulu untuk memberi konfirmasi.",
  confirmUnavailableError: "Konfirmasi hanya tersedia untuk tempat yang sudah disetujui.",
  confirmSubmitError: "Gagal menyimpan konfirmasi. Silakan coba lagi.",

  reportButtonLabel: "Laporkan tempat ini",
  reportDialogTitle: "Laporkan tempat",
  reportDialogSubtitle:
    "Beri tahu admin jika informasi tempat ini salah, tutup, duplikat, atau spam.",
  reportReasonLabel: "Alasan laporan",
  reportDetailLabel: "Detail tambahan (opsional)",
  reportDetailPlaceholder: "Contoh: Kafe ini sudah tutup permanen sejak bulan lalu.",
  reportSubmitLabel: "Kirim laporan",
  reportSubmittingLabel: "Mengirim...",
  reportCancelLabel: "Batal",
  reportSuccessMessage: "Laporan terkirim dan masuk ke antrean peninjauan admin.",
  reportOpenStatusMessage: "Laporanmu untuk tempat ini sedang ditinjau admin.",
  reportCooldownStatusMessage: (nextDate: string | null) =>
    nextDate
      ? `Kamu sudah mengirim laporan untuk tempat ini. Laporan baru bisa dikirim lagi mulai ${nextDate}.`
      : "Kamu hanya bisa mengirim 1 laporan setiap 30 hari untuk tempat yang sama.",
  reportCooldownError:
    "Kamu baru saja melaporkan tempat ini. Laporan berikutnya bisa dikirim setelah jeda 30 hari.",
  reportDuplicateError: "Kamu sudah memiliki laporan yang sedang ditinjau untuk tempat ini.",
  reportRateLimitError:
    "Kamu sudah mencapai batas laporan harian (maksimal 10 laporan per hari). Coba lagi besok ya.",
  reportUnauthenticatedError: "Silakan masuk terlebih dahulu untuk mengirim laporan.",
  reportSubmitError: "Gagal mengirim laporan. Silakan coba lagi.",

  adminPanelTitle: "Panel Moderasi Admin",
  adminPanelSubtitle:
    "Tinjau tempat baru, usulan perubahan kondisi, dan laporan pengguna sebelum tampil di peta publik.",
  adminNavPlaces: "Antrean Tempat",
  adminNavConfirmations: "Usulan Perubahan",
  adminNavReports: "Laporan",
  adminUnauthenticatedError: "Silakan masuk sebagai admin terlebih dahulu.",
  adminForbiddenError: "Akses ditolak. Hanya admin yang dapat melakukan tindakan ini.",
  adminNotFoundError: "Data yang diminta tidak ditemukan.",
  adminActionFailedError: "Gagal menyimpan perubahan. Silakan coba lagi.",

  adminPlacesEmptyTitle: "Antrean tempat kosong",
  adminPlacesEmptyDesc: "Semua tempat yang diajukan pengguna sudah selesai ditinjau.",
  adminPlaceNameLabel: "Nama tempat (bisa dirapikan sebelum disetujui)",
  adminPlaceCityLabel: "Kota / Wilayah",
  adminPlaceCityPlaceholder: "Contoh: Batam",
  adminSubmittedBy: "Diajukan oleh",
  adminApproveButton: "Setujui & Publikasikan",
  adminApprovingButton: "Menyetujui...",
  adminRejectButton: "Tolak",
  adminRejectReasonLabel: "Alasan penolakan (wajib)",
  adminRejectReasonPlaceholder: "Contoh: Tempat duplikat / bukan lokasi kerja / data tidak valid.",
  adminRejectConfirmButton: "Konfirmasi Tolak",
  adminRejectingButton: "Menolak...",
  adminApproveSuccess: "Tempat disetujui dan langsung tampil di peta.",
  adminRejectSuccess: "Tempat ditolak dengan alasan tercatat.",

  adminConfirmationsEmptyTitle: "Belum ada usulan perubahan pending",
  adminConfirmationsEmptyDesc:
    "Usulan perubahan fasilitas yang belum mencapai konsensus akan muncul di sini.",
  adminConfirmCurrentLabel: "Data saat ini",
  adminConfirmProposedLabel: "Usulan pengguna",
  adminConfirmApproveButton: "Terapkan Perubahan",
  adminConfirmRejectButton: "Tolak Usulan",
  adminConfirmApplySuccess: "Perubahan kondisi tempat berhasil diterapkan.",
  adminConfirmRejectSuccess: "Usulan perubahan ditolak.",

  adminReportsEmptyTitle: "Belum ada laporan terbuka",
  adminReportsEmptyDesc: "Semua laporan pengguna sudah ditangani.",
  adminReportsTabOpen: "Terbuka",
  adminReportsTabAll: "Semua Riwayat",
  adminReportViewPlace: "Buka Halaman Tempat",
  adminReportResolveButton: "Tandai Selesai",
  adminReportDismissButton: "Abaikan",
  adminReportResolveSuccess: "Laporan ditandai selesai.",
  adminReportDismissSuccess: "Laporan diabaikan.",

  adminEditSectionTitle: "Moderasi Admin",
  adminEditSectionSubtitle:
    "Perbarui data jika ada kesalahan/vandalisme atau hapus tempat dari database.",
  adminEditToggleButton: "Edit Data Tempat",
  adminSaveChangesButton: "Simpan Perubahan",
  adminSavingChangesButton: "Menyimpan...",
  adminUpdatePlaceSuccess: "Data tempat berhasil diperbarui.",
  adminDeleteButton: "Hapus Tempat",
  adminDeleteConfirmPrompt:
    "Yakin ingin menghapus tempat ini permanen? Semua konfirmasi dan laporan terkait ikut terhapus.",
  adminDeleteConfirmButton: "Ya, Hapus Permanen",
  adminDeletingButton: "Menghapus...",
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

export const REPORT_STATUS_LABELS: Record<Enums<"report_status">, string> = {
  open: "Terbuka",
  resolved: "Selesai",
  dismissed: "Diabaikan",
};

export const PLACE_STATUS_LABELS: Record<Enums<"place_status">, string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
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
