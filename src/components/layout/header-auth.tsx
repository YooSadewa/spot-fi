import { LogOut, ShieldCheck, User } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/actions/auth";
import { getCurrentUserProfile } from "@/lib/auth";
import { APP_TEXT } from "@/lib/constants";

export async function HeaderAuth() {
  const { userId, profile } = await getCurrentUserProfile();

  if (!userId || !profile) {
    return (
      <Link
        href="/login"
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-muted"
      >
        <User className="h-4 w-4 text-secondary-text" strokeWidth={1.75} aria-hidden="true" />
        <span>{APP_TEXT.loginButton}</span>
      </Link>
    );
  }

  const initial = profile.display_name.trim().charAt(0).toUpperCase() || "P";

  return (
    <div className="flex items-center gap-2">
      {profile.role === "admin" ? (
        <Link
          href="/admin/places"
          className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-primary/20 bg-accent-tint px-3 text-xs font-semibold text-primary transition-colors duration-150 hover:opacity-90"
        >
          <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">{APP_TEXT.adminLabel}</span>
        </Link>
      ) : null}

      <div className="flex min-h-[48px] items-center gap-2 rounded-full border border-border bg-background pr-3 pl-1.5">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatar_url}
            alt={profile.display_name}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent-tint text-xs font-semibold text-primary"
          >
            {initial}
          </span>
        )}
        <span className="hidden max-w-[140px] truncate text-sm font-semibold text-foreground sm:inline">
          {profile.display_name}
        </span>
      </div>

      <form action={signOutAction}>
        <button
          type="submit"
          aria-label={APP_TEXT.logoutButton}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-full border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-muted"
        >
          <LogOut className="h-4 w-4 text-secondary-text" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden md:inline">{APP_TEXT.logoutButton}</span>
        </button>
      </form>
    </div>
  );
}

export function HeaderAuthSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-12 w-24 animate-pulse rounded-full border border-border bg-muted"
    />
  );
}
