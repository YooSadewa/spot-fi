# Implementation Plan — Spot-Fi (MVP)

> **Spot-Fi**: website peta untuk mahasiswa dan pekerja WFC: menemukan tempat yang punya **colokan listrik** dan **wifi** untuk mengerjakan tugas atau pekerjaan. Data dikumpulkan secara crowdsource dan dimoderasi admin. Multi-kota terjadi otomatis dari koordinat tempat.

Dokumen ini adalah sumber kebenaran untuk pengembangan. Skema database ada di `001_init_schema.sql` (salin ke `supabase/migrations/<timestamp>_init_schema.sql`).

---

## 1. Keputusan yang sudah terkunci

| Area           | Keputusan                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope MVP      | Peta tempat nugas dengan info colokan dan wifi, plus alur kontribusi dan moderasi                                                            |
| Platform       | Web saja (mobile-first, responsif), tanpa PWA                                                                                                |
| Auth           | Login Google (Supabase Auth) wajib untuk berkontribusi, melihat peta tanpa login                                                             |
| Moderasi       | Tempat baru berstatus `pending` sampai di-approve manual oleh admin                                                                          |
| Perubahan info | Vote "sudah berubah" dari user langsung berlaku (latest wins); riwayat tersimpan                                                             |
| Multi-kota     | Tidak ada tabel kota. Satu peta global, query berdasarkan bounding box. Kolom `city` (teks, opsional) diisi otomatis lewat reverse geocoding |
| Stack          | Next.js fullstack (App Router, TypeScript), Supabase (Postgres + PostGIS + Auth), MapLibre GL JS                                             |
| Data access    | Tanpa ORM: `supabase-js` + fungsi SQL (RPC) + RLS                                                                                            |
| Tile peta      | MapTiler Free di awal, lalu PMTiles self-hosted bila pengguna ramai                                                                          |
| Hosting        | Vercel (Hobby) + Supabase Free (non-komersial, tanpa iklan/pendapatan)                                                                       |

---

## 2. Kebutuhan

### 2.1 Kebutuhan fungsional (FR)

**A. Peta dan penemuan**

- FR-01 Peta interaktif dengan marker tempat yang sudah terdata.
- FR-02 Klik marker membuka kartu detail singkat (nama, status colokan, status wifi).
- FR-03 Filter: hanya yang ada colokan, hanya yang ada wifi.
- FR-04 Pencarian tempat berdasarkan nama.
- FR-05 Tombol "dekat saya" (geolocation) dengan fallback bila izin ditolak.
- FR-06 Clustering marker saat zoom out.

**B. Detail tempat**

- FR-07 Halaman detail: nama, alamat, koordinat, jam buka, kategori.
- FR-08 Info colokan: tidak ada / sedikit / cukup / banyak.
- FR-09 Info wifi: tidak ada / lambat / oke / kencang, dan kecepatan (Mbps) opsional.
- FR-10 Tampilkan "terakhir diverifikasi" dan jumlah konfirmasi "masih benar" (90 hari terakhir); beri label "perlu dicek ulang" jika lebih dari 90 hari.

**C. Kontribusi**

- FR-11 Login Google untuk berkontribusi.
- FR-12 Tambah tempat baru: pilih titik di peta + isi form.
- FR-13 Konfirmasi atau perbarui info: "masih benar" / "sudah berubah" (dengan nilai baru).
- FR-14 Laporkan data salah atau spam.

**D. Moderasi dan admin**

- FR-15 Tempat baru `pending` sampai di-approve atau di-reject admin (dengan alasan).
- FR-16 Halaman admin: antrean tempat `pending`, antrean laporan.
- FR-17 Peringatan kandidat duplikat (radius dekat + nama mirip) sebelum submit.
- FR-18 (opsional) Halaman profil sederhana berisi kontribusi pengguna.

### 2.2 Kebutuhan non-fungsional (NFR)

| ID     | Kebutuhan                                                                          |
| ------ | ---------------------------------------------------------------------------------- |
| NFR-01 | Halaman utama dengan peta interaktif ≤ 3 detik di 4G                               |
| NFR-02 | Marker diambil per bounding box area terlihat, bukan semua sekaligus               |
| NFR-03 | Mobile-first dan responsif                                                         |
| NFR-04 | Tambah tempat bisa selesai ≤ 1 menit (form singkat, dominan pilihan)               |
| NFR-05 | Antarmuka berbahasa Indonesia; teks dipisah agar siap i18n                         |
| NFR-06 | RLS di semua tabel; izin admin berdasarkan kolom `role`                            |
| NFR-07 | Validasi server (Zod), rate limit per akun (5 tempat/hari, 10 laporan/hari)        |
| NFR-08 | Lokasi pengguna hanya dipakai di klien, tidak disimpan                             |
| NFR-09 | Data pribadi minimal: ID akun, nama tampilan, avatar (email tetap di `auth.users`) |
| NFR-10 | Setiap data punya timestamp dan jejak kontributor                                  |
| NFR-11 | Info yang tidak diverifikasi >90 hari ditandai "perlu dicek ulang"                 |
| NFR-12 | Berjalan di free tier tanpa SLA ketat                                              |
| NFR-13 | Aman dari habisnya kuota tile (peringatan di dashboard provider)                   |
| NFR-14 | TypeScript strict, skema ter-versi di migration                                    |
| NFR-15 | SEO dasar: halaman tempat bisa di-index (SSR, metadata, sitemap)                   |
| NFR-16 | Aksesibilitas dasar: kontras, navigasi keyboard, label ARIA pada kontrol peta      |

### 2.3 Di luar scope MVP

Review teks panjang, upload foto, PWA/offline, navigasi rute, gamifikasi, notifikasi, atribut tambahan (suasana, kebisingan, harga), moderator per wilayah, persetujuan perubahan berbasis beberapa user.

---

## 3. Arsitektur

```mermaid
flowchart LR
  U[Browser<br/>React + MapLibre] -->|RPC places_in_bbox / search_places<br/>(baca, anon atau user)| S[(Supabase<br/>Postgres + PostGIS + RLS)]
  U -->|Server Actions<br/>(tulis)| N[Next.js server]
  N -->|supabase-js sebagai user<br/>RLS tetap berlaku| S
  N -->|reverse geocode<br/>saat submit tempat| G[Geocoder]
  U -->|OAuth| A[Supabase Auth<br/>Google]
  U -->|tile vektor| T[Tile provider<br/>MapTiler -> PMTiles]
```

**Alur baca:** klien memanggil RPC `places_in_bbox` ke Supabase setiap peta berhenti digeser (debounce). RLS hanya mengembalikan tempat `approved`.

**Alur tulis:** form → Server Action → validasi Zod → cek sesi → reverse geocode (non-fatal) → insert dengan RLS sebagai user (`status = 'pending'`). Rate limit ditegakkan oleh trigger database.

**Admin:** halaman `/admin` memeriksa `role` di server, dan RLS memastikan hanya admin yang bisa mengubah `status`.

**Prinsip:** jangan pakai `service_role` key di MVP. Semua akses lewat user (anon atau terautentikasi) sehingga RLS selalu berlaku.

---

## 4. Tech stack

| Lapisan           | Pilihan                                                                     |
| ----------------- | --------------------------------------------------------------------------- |
| Framework         | Next.js (App Router) + TypeScript strict                                    |
| UI                | Tailwind CSS + shadcn/ui                                                    |
| Peta              | MapLibre GL JS via `react-map-gl/maplibre`                                  |
| Database          | Supabase Postgres + PostGIS + `pg_trgm`                                     |
| Auth              | Supabase Auth (Google OAuth) + `@supabase/ssr`                              |
| Akses data        | `supabase-js` + RPC SQL, tipe di-generate (`supabase gen types typescript`) |
| Fetching klien    | TanStack Query                                                              |
| Form dan validasi | React Hook Form + Zod                                                       |
| Geocoding         | Nominatim atau MapTiler Geocoding (dipanggil dari Server Action)            |
| Migrasi           | Supabase CLI                                                                |
| Test              | Vitest (unit), Playwright (e2e inti), tes RLS di SQL                        |
| Kualitas          | pnpm, ESLint, Prettier, GitHub Actions                                      |
| Monitoring        | Sentry free (opsional), Vercel Analytics                                    |
| Hosting           | Vercel + Supabase                                                           |

---

## 5. Model data (ringkas)

Detail lengkap ada di `001_init_schema.sql`.

| Tabel                 | Fungsi                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`            | 1 baris per akun (nama, avatar, `role`); dibuat otomatis oleh trigger di `auth.users`                                              |
| `places`              | Tempat: koordinat `geography(Point,4326)`, `outlet_level`, `wifi_quality`, `wifi_speed_mbps`, `status`, `city`, `last_verified_at` |
| `place_confirmations` | Satu suara per user per tempat: `still_correct` / `changed` (+ nilai yang diamati)                                                 |
| `place_reports`       | Laporan data salah/spam; satu laporan terbuka per user per tempat                                                                  |

**RPC:** `places_in_bbox`, `search_places`, `find_similar_places`.

**Perilaku penting**

- Vote `changed` langsung menimpa nilai di `places` (trigger `apply_confirmation`), riwayat tetap di `place_confirmations`.
- Approve/reject mencatat `reviewed_by` dan `reviewed_at` (trigger).
- `role` tidak bisa diubah dari klien (column-level grant).
- Label "perlu dicek ulang" dihitung di aplikasi dari `last_verified_at`.

---

## 6. Struktur proyek

```
spot-fi/
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/
│  │  └─ <timestamp>_init_schema.sql
│  ├─ tests/                      # tes RLS (SQL/pgTAP atau skrip)
│  └─ seed.sql                    # data contoh tempat di Batam
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx
│  │  ├─ page.tsx                 # peta utama
│  │  ├─ places/[id]/page.tsx     # detail tempat (SSR)
│  │  ├─ places/new/page.tsx      # form tambah tempat
│  │  ├─ login/page.tsx
│  │  ├─ auth/callback/route.ts   # penukaran code OAuth
│  │  ├─ me/page.tsx              # (opsional) profil kontribusi
│  │  ├─ admin/
│  │  │  ├─ layout.tsx            # guard role admin
│  │  │  ├─ places/page.tsx       # antrean pending
│  │  │  └─ reports/page.tsx      # antrean laporan
│  │  └─ sitemap.ts
│  ├─ actions/                    # Server Actions
│  │  ├─ places.ts                # createPlace
│  │  ├─ confirmations.ts         # submitConfirmation
│  │  ├─ reports.ts               # createReport
│  │  └─ admin.ts                 # reviewPlace, resolveReport
│  ├─ components/
│  │  ├─ map/                     # MapView, MarkerLayer, LocationButton, FilterBar
│  │  ├─ places/                  # PlaceCard, PlaceForm, ConfirmPanel, ReportDialog
│  │  └─ ui/                      # shadcn
│  ├─ lib/
│  │  ├─ supabase/                # client.ts, server.ts, proxy/middleware helper
│  │  ├─ validation/              # place.ts, confirmation.ts, report.ts (Zod)
│  │  ├─ geocode.ts
│  │  ├─ places-queries.ts        # pembungkus RPC + select
│  │  ├─ staleness.ts             # logika label >90 hari
│  │  └─ constants.ts             # label enum bahasa Indonesia
│  └─ types/
│     └─ database.ts              # hasil supabase gen types
├─ tests/e2e/
├─ .env.example
└─ IMPLEMENTATION_PLAN.md
```

---

## 7. Konvensi

**Environment variables (`.env.example`)**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=        # anon/publishable key
NEXT_PUBLIC_MAP_STYLE_URL=            # URL style MapLibre (berisi key tile; batasi per domain di dashboard provider)
NEXT_PUBLIC_DEFAULT_CENTER=104.03,1.13   # lng,lat fallback (Batam)
NEXT_PUBLIC_DEFAULT_ZOOM=12
GEOCODER_BASE_URL=
GEOCODER_USER_AGENT=                  # wajib diisi untuk Nominatim (identitas aplikasi + kontak)
```

**Aturan kode**

1. Urutan koordinat selalu `[lng, lat]` (MapLibre, GeoJSON, PostGIS). Jangan terbalik.
2. Insert lokasi ke kolom `geography` memakai string EWKT: `SRID=4326;POINT(<lng> <lat>)`.
3. Semua input dari klien divalidasi Zod di Server Action; skema yang sama boleh dipakai di form.
4. Akses data hanya lewat `src/lib/places-queries.ts` dan Server Actions, tidak tersebar di komponen.
5. Server Action mengembalikan hasil terstruktur `{ ok: true, data } | { ok: false, error: { code, message } }`, bukan melempar error ke UI.
6. Terjemahkan error trigger (rate limit) menjadi pesan ramah berbahasa Indonesia.
7. Teks UI berbahasa Indonesia, dikumpulkan di `constants.ts` (label enum) agar mudah dipindah ke i18n.
8. Jangan pakai `service_role` di kode aplikasi MVP.
9. Setiap perubahan skema = file migration baru; jangan edit migration yang sudah dijalankan. Setelahnya jalankan `supabase gen types typescript`.
10. Panggilan geocoder harus punya timeout (±3 detik); jika gagal, `city` dibiarkan `null` dan submit tetap lanjut.

**Skema Zod tempat (acuan)**

- `name`: 2–120 karakter; `category`: enum; `address`: opsional ≤ 300; `opening_hours`: opsional ≤ 200
- `lat` −90..90, `lng` −180..180
- `outlet_level`: `none | few | enough | many`; `wifi_quality`: `none | slow | ok | fast`
- `wifi_speed_mbps`: opsional 0..10000; `notes`: opsional ≤ 500

---

## 8. Tahapan implementasi

Ukuran: **S** = setengah hari–1 hari, **M** = 1–3 hari, **L** = 3+ hari (perkiraan kasar untuk satu developer paruh waktu).

### Fase 0 — Setup fondasi (S)

- [ ] Buat repo, inisialisasi Next.js (App Router, TypeScript strict), pnpm.
- [ ] Pasang Tailwind dan shadcn/ui; ESLint + Prettier.
- [ ] `supabase init`, buat proyek Supabase (dev), isi `.env.local` dari `.env.example`.
- [ ] GitHub Actions: lint + typecheck + test.
- [ ] Hubungkan repo ke Vercel (preview deployment).

**Selesai bila:** `pnpm dev` berjalan, CI hijau, preview Vercel tampil.

### Fase 1 — Database (M)

- [ ] Salin `001_init_schema.sql` ke `supabase/migrations/`.
- [ ] Jalankan lokal (`supabase start` / `supabase db reset`); perbaiki bila ada error.
- [ ] Tulis tes RLS (lihat bagian 9) untuk skenario anon, user, user lain, admin.
- [ ] `supabase gen types typescript` → `src/types/database.ts`.
- [ ] `seed.sql`: 10–15 tempat contoh di Batam (status `approved`).
- [ ] Push migration ke proyek Supabase dev.

**Selesai bila:** semua tes RLS lolos; `places_in_bbox` mengembalikan data seed untuk bounding box Batam.

### Fase 2 — Autentikasi (M) — FR-11

- [ ] Buat OAuth client Google di Google Cloud Console; aktifkan provider Google di Supabase; set redirect URI.
- [ ] Buat helper `lib/supabase/client.ts` dan `server.ts` dengan `@supabase/ssr`; pasang proses refresh sesi (middleware/proxy sesuai dokumentasi untuk versi Next.js yang dipakai).
- [ ] Halaman `/login`, route `/auth/callback`, tombol login/logout di header (avatar + nama).
- [ ] Angkat akun sendiri jadi admin dengan SQL manual (lihat akhir file migration).

**Selesai bila:** login/logout Google berfungsi di lokal dan preview; baris `profiles` terbentuk otomatis; role admin terbaca di server.

### Fase 3 — Peta (read-only) (L) — FR-01, 02, 03, 05, 06

- [ ] Komponen `MapView` (MapLibre, style dari env, pusat awal dari geolokasi atau fallback Batam).
- [ ] Ambil marker dengan `places_in_bbox` saat `moveend` (debounce ±300 ms) lewat TanStack Query; kirim bbox dan filter.
- [ ] Render sebagai sumber GeoJSON dengan clustering bawaan MapLibre; marker berbeda untuk kondisi colokan/wifi.
- [ ] Klik marker → kartu ringkas (bottom sheet di mobile, popup di desktop) dengan tautan ke detail.
- [ ] Filter bar: "Ada colokan", "Ada wifi".
- [ ] Tombol "dekat saya" dengan penanganan izin ditolak.
- [ ] Empty state: "Belum ada tempat di area ini" + tombol tambah tempat.
- [ ] Atribusi peta/provider tampil sesuai syarat lisensi.

**Selesai bila:** peta tampil ≤ 3 detik di 4G, marker menyesuaikan area saat digeser, cluster dan filter bekerja, tanpa error di konsol.

### Fase 4 — Pencarian dan halaman detail (M) — FR-04, 07–10

- [ ] Kotak penx`carian dengan RPC `search_places` (debounce), hasil mengarahkan peta ke tempat.
- [ ] Halaman `/places/[id]` (SSR): semua info, label kondisi berbahasa Indonesia, `generateMetadata`.
- [ ] Hitung konfirmasi "masih benar" 90 hari terakhir; tampilkan "terakhir diverifikasi" dan label "perlu dicek ulang" (`staleness.ts`).
- [ ] `sitemap.ts` untuk tempat `approved`.

**Selesai bila:** detail tempat bisa dibuka langsung lewat URL, metadata benar, label usang muncul pada data uji yang lama.

### Fase 5 — Tambah tempat (L) — FR-12, 17

- [ ] Halaman `/places/new` (wajib login; arahkan ke login jika belum).
- [ ] Pemilih titik di peta (marker yang bisa digeser) + form (React Hook Form + Zod).
- [ ] Sebelum submit: panggil `find_similar_places`; tampilkan kandidat duplikat dan minta konfirmasi.
- [ ] Server Action `createPlace`: validasi → cek sesi → reverse geocode (timeout, non-fatal) → insert `pending` dengan EWKT → kembalikan hasil.
- [ ] Tangani error rate limit dengan pesan ramah.
- [ ] Layar sukses: "Terima kasih, tempatmu menunggu persetujuan admin."

**Selesai bila:** user login bisa menambah tempat, tempat berstatus `pending` dan belum tampil di peta publik, duplikat terdeteksi, batas harian bekerja.

### Fase 6 — Konfirmasi dan laporan (M) — FR-13, 14, 10

- [ ] Panel di halaman detail: "Masih benar" dan "Sudah berubah" (form nilai baru colokan/wifi/kecepatan).
- [ ] Server Action `submitConfirmation` dengan upsert pada `(place_id, user_id)`.
- [ ] Dialog laporan (alasan + detail) dan Server Action `createReport`.
- [ ] Tampilkan status user pada tempat itu (sudah memberi suara) agar tidak bingung.
- [ ] Pengguna tak login diarahkan ke login saat menekan aksi.

**Selesai bila:** vote "sudah berubah" langsung mengubah nilai di peta dan detail; vote ulang memperbarui, bukan menggandakan; laporan masuk ke antrean admin.

### Fase 7 — Admin (M) — FR-15, 16

- [ ] `admin/layout.tsx`: periksa role di server, selain admin dialihkan.
- [ ] Antrean `pending`: daftar + mini-peta + detail; aksi Approve dan Reject (alasan wajib); admin bisa merapikan `city` dan nama saat approve.
- [ ] Antrean laporan: tandai `resolved` atau `dismissed`; tautan ke tempat terkait.
- [ ] Admin dapat menghapus atau mengubah nilai tempat jika terjadi vandalisme.

**Selesai bila:** hanya admin yang bisa mengakses dan mengubah; user biasa ditolak oleh UI dan oleh RLS; approve membuat tempat tampil di peta.

### Fase 8 — Polesan dan rilis (M)

- [ ] Audit responsif di ukuran HP umum; periksa aksesibilitas dasar (kontras, keyboard, ARIA).
- [ ] Halaman error/404, loading skeleton, pesan saat gagal memuat marker.
- [ ] (Opsional) `/me` profil kontribusi — FR-18.
- [ ] Buat proyek Supabase produksi, jalankan migration, set env di Vercel, tambahkan redirect URI produksi di Google OAuth.
- [ ] Batasi API key tile per domain; atur peringatan kuota di dashboard provider.
- [ ] Sentry (opsional) dan Vercel Analytics.
- [ ] Isi data awal tempat nyata di Batam; uji menyeluruh dengan checklist (bagian 10).

**Selesai bila:** situs produksi dapat diakses, checklist smoke test lolos, admin produksi sudah ditetapkan.

---

## 9. Strategi pengujian

**Tes RLS (wajib, karena keamanan ada di database)**

| Skenario                                        | Hasil yang diharapkan |
| ----------------------------------------------- | --------------------- |
| Anon membaca `places`                           | Hanya `approved`      |
| Anon insert ke `places`                         | Ditolak               |
| User insert tempat dengan `status = 'approved'` | Ditolak               |
| User A membaca `pending` milik user B           | Tidak terlihat        |
| User mengubah `role` miliknya                   | Ditolak               |
| User mengubah `status` tempat                   | Ditolak               |
| User memberi vote pada tempat `pending`         | Ditolak               |
| User mengubah vote milik user lain              | Ditolak               |
| Admin approve/reject/hapus                      | Berhasil              |
| Tempat ke-6 dalam 24 jam oleh non-admin         | Ditolak oleh trigger  |

**Unit (Vitest):** skema Zod, `staleness.ts`, pembungkus query (mock).

**E2E (Playwright, 2–3 alur inti):**

1. Buka peta → filter colokan → klik marker → buka detail.
2. Login (user uji) → tambah tempat → muncul di antrean admin.
3. Admin approve → tempat muncul di peta → user memberi vote "sudah berubah" → nilai berubah.

Catatan: login Google sulit diotomasi; untuk e2e buat user uji di lingkungan test (misalnya login email/password khusus test atau sesi yang disiapkan lewat Supabase lokal).

---

## 10. Checklist smoke test rilis

- [ ] Peta tampil dan bisa digeser tanpa login.
- [ ] Marker dan cluster muncul; filter bekerja.
- [ ] Pencarian menemukan tempat dan memindahkan peta.
- [ ] Detail tempat dibuka lewat URL langsung.
- [ ] Login Google berhasil di domain produksi.
- [ ] Tambah tempat → `pending` → admin approve → tampil.
- [ ] Vote "masih benar" dan "sudah berubah" bekerja.
- [ ] Laporan masuk ke antrean admin.
- [ ] User biasa tidak bisa membuka `/admin`.
- [ ] Atribusi peta tampil; tidak ada key rahasia di bundle klien.

---

## 11. Risiko dan mitigasi

| Risiko                                       | Dampak                       | Mitigasi                                                                                                                    |
| -------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Kuota tile MapTiler habis                    | Peta mati                    | Peringatan kuota; batasi key per domain; siapkan jalur pindah ke PMTiles lewat `NEXT_PUBLIC_MAP_STYLE_URL`                  |
| Proyek Supabase free dijeda saat tidak aktif | Situs tidak bisa memuat data | Pantau; pertimbangkan upgrade saat sudah dipakai nyata (cek syarat terbaru di dokumentasi Supabase)                         |
| Vote "sudah berubah" dimanfaatkan iseng      | Info salah                   | Satu vote per akun per tempat, rate limit, riwayat tersimpan, admin bisa mengembalikan nilai; backlog: ambang beberapa user |
| Kesalahan RLS                                | Kebocoran/manipulasi data    | Tes RLS wajib di CI; tanpa `service_role` di aplikasi                                                                       |
| Batas geocoder publik                        | `city` kosong                | Panggil hanya saat submit, ada timeout, kegagalan non-fatal; ganti provider bila perlu                                      |
| Peta kosong di kota baru                     | Pengguna kecewa              | Pesan "jadilah yang pertama" + tombol tambah tempat                                                                         |
| Spam/duplikat                                | Data kotor                   | Login wajib, `find_similar_places`, approval manual, laporan                                                                |
| Admin tunggal jadi bottleneck                | Antrean menumpuk             | Backlog: role moderator                                                                                                     |
| Salah urutan lat/lng                         | Marker salah tempat          | Aturan koordinat `[lng, lat]` di konvensi + tes                                                                             |

---

## 12. Backlog pasca-MVP

1. Ambang persetujuan perubahan oleh beberapa user.
2. Upload foto tempat.
3. Atribut tambahan (suasana, kebisingan, harga, jam ramai).
4. PWA dan mode offline.
5. Migrasi tile ke PMTiles self-hosted.
6. Role moderator per wilayah dan notifikasi.
7. Halaman SEO per kota (memanfaatkan kolom `city`).
8. i18n (bahasa Inggris).

---

## 13. Catatan untuk AI assistant yang membantu ngoding

- Ikuti keputusan di bagian 1 dan konvensi di bagian 7; jangan menambah ORM atau backend terpisah.
- Jangan menggunakan `service_role` key di kode aplikasi.
- Urutan koordinat `[lng, lat]`; insert `geography` lewat EWKT `SRID=4326;POINT(lng lat)`.
- Query geospasial dibuat sebagai fungsi SQL (RPC); jangan memuat semua tempat ke klien.
- Perubahan skema selalu lewat migration baru, lalu regenerasi tipe.
- Setiap Server Action: validasi Zod → cek sesi → operasi database sebagai user → hasil terstruktur.
- Kerjakan per fase (bagian 8) dan hormati kriteria "Selesai bila" sebelum lanjut.
