import { MapPin, Wifi, Zap } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUserProfile } from "@/lib/auth";
import { APP_TEXT } from "@/lib/constants";

async function AuthStatusBanner() {
  const { userId, profile } = await getCurrentUserProfile();

  if (!userId || !profile) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold text-foreground">Belum masuk akun</p>
          <p className="text-sm text-secondary-text">
            Lihat peta tetap terbuka tanpa login. Masuk dengan Google untuk tambah atau cek spot.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity duration-150 hover:opacity-90"
        >
          {APP_TEXT.loginTitle}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-success/20 bg-success-tint p-6">
      <p className="text-sm font-semibold text-success">
        Masuk sebagai {profile.display_name} ({profile.role})
      </p>
      <p className="text-sm text-secondary-text">
        Profil sudah terhubung otomatis dengan Supabase Auth.
      </p>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-accent-tint px-3 py-1 text-xs font-semibold text-primary">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Spot-Fi MVP</span>
        </div>

        <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.4px] text-foreground sm:text-4xl sm:leading-[42px] sm:tracking-[-0.5px]">
          Cari spot nugas dengan colokan dan Wifi yang jelas
        </h1>

        <p className="text-base leading-6 text-secondary-text">
          Peta interaktif MapLibre akan hadir di Fase 3. Saat ini fondasi database dan autentikasi
          Google sudah aktif.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <span className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-semibold text-foreground">
            <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Info colokan 4 level</span>
          </span>
          <span className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-semibold text-foreground">
            <Wifi className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Kualitas &amp; kecepatan Wifi</span>
          </span>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="h-24 w-full animate-pulse rounded-2xl border border-border bg-card" />
        }
      >
        <AuthStatusBanner />
      </Suspense>
    </main>
  );
}
