import { NextResponse, type NextRequest } from "next/server";
import { parseVercelIpCountry } from "@/lib/geo-ip";
import { searchGeocodePlaces } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

function isWithinIndonesiaBounds(center: { lat: number; lng: number } | null): boolean {
  if (!center) return false;
  return center.lat >= -11 && center.lat <= 6 && center.lng >= 95 && center.lng <= 141;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const query = (searchParams.get("q") ?? "").trim();
  if (query.length < 3) {
    return NextResponse.json({ results: [] });
  }

  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  const parsedLat = rawLat !== null ? Number(rawLat) : NaN;
  const parsedLng = rawLng !== null ? Number(rawLng) : NaN;

  const center =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    Math.abs(parsedLat) <= 90 &&
    Math.abs(parsedLng) <= 180
      ? { lat: parsedLat, lng: parsedLng }
      : null;

  // Prefer Vercel edge country header; locally fall back to "id" when centered in Indonesia
  // so border cities like Batam do not auto-jump across the strait to Singapore.
  const countryCode =
    parseVercelIpCountry(request.headers) ?? (isWithinIndonesiaBounds(center) ? "id" : null);

  const results = await searchGeocodePlaces(query, center, { limit: 5, countryCode });

  return NextResponse.json(
    { results },
    {
      headers: {
        "Cache-Control": "private, max-age=60",
      },
    },
  );
}
