import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type UserProfile = Pick<Tables<"profiles">, "id" | "display_name" | "avatar_url" | "role">;

export interface AuthSession {
  userId: string | null;
  profile: UserProfile | null;
}

/**
 * Fetches the authenticated user ID and matching profile row on the server.
 */
export async function getCurrentUserProfile(): Promise<AuthSession> {
  // Supabase's GoTrueClient reads Date.now() during __loadSession; wait for
  // an incoming request so Next.js partial prefetching does not trip on it.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, role")
    .eq("id", user.id)
    .single();

  return {
    userId: user.id,
    profile: profile ?? {
      id: user.id,
      display_name:
        (user.user_metadata?.full_name as string | undefined) ??
        (user.user_metadata?.name as string | undefined) ??
        "Pengguna",
      avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
      role: "user",
    },
  };
}
