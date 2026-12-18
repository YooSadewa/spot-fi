import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NewPlaceForm } from "@/components/places/new-place-form";
import { getCurrentUserProfile } from "@/lib/auth";
import { APP_TEXT } from "@/lib/constants";
import { resolveServerMapView } from "@/lib/geo-ip";

export const metadata: Metadata = {
  title: `${APP_TEXT.newPlaceTitle} — ${APP_TEXT.brandName}`,
  description: APP_TEXT.newPlaceSubtitle,
};

async function NewPlaceAuthGate() {
  const { userId } = await getCurrentUserProfile();
  if (!userId) {
    redirect("/login?next=/places/new");
  }

  const defaultView = resolveServerMapView(await headers());

  return (
    <NewPlaceForm
      defaultCoords={{
        lng: defaultView.lng,
        lat: defaultView.lat,
      }}
    />
  );
}

function NewPlaceSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
    </div>
  );
}

export default function NewPlacePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md px-2 -ml-2 text-sm font-semibold text-secondary-text transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>{APP_TEXT.backToMap}</span>
        </Link>
      </div>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl leading-[30px] font-bold tracking-[-0.3px] text-foreground">
          {APP_TEXT.newPlaceTitle}
        </h1>
        <p className="text-sm leading-6 text-secondary-text">{APP_TEXT.newPlaceSubtitle}</p>
      </header>

      <Suspense fallback={<NewPlaceSkeleton />}>
        <NewPlaceAuthGate />
      </Suspense>
    </main>
  );
}
