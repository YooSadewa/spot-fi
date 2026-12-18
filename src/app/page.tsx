import { headers } from "next/headers";
import { Suspense } from "react";
import { MapView } from "@/components/map/map-view";
import { resolveServerMapView } from "@/lib/geo-ip";

async function HomeMapLoader() {
  const initialView = resolveServerMapView(await headers());
  return <MapView initialView={initialView} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-[calc(100dvh-4rem)] w-full bg-background" />}>
      <HomeMapLoader />
    </Suspense>
  );
}
