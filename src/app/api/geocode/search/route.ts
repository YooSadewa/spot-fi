import { NextResponse, type NextRequest } from "next/server";
import { searchGeocodePlaces } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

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

  const results = await searchGeocodePlaces(query, center, { limit: 5 });

  return NextResponse.json(
    { results },
    {
      headers: {
        "Cache-Control": "private, max-age=60",
      },
    },
  );
}
