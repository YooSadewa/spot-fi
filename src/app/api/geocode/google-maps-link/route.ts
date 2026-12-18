import { NextResponse, type NextRequest } from "next/server";
import { resolveGoogleMapsLink } from "@/lib/google-maps-link";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const input =
    body && typeof body === "object" && typeof (body as { input?: unknown }).input === "string"
      ? (body as { input: string }).input
      : "";

  const result = await resolveGoogleMapsLink(input);
  if (!result.ok) {
    const status = result.code === "FETCH_FAILED" ? 502 : 422;
    return NextResponse.json({ error: result.code }, { status });
  }

  return NextResponse.json(result.data);
}
