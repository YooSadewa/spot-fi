import { AlertCircle, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { APP_TEXT } from "@/lib/constants";
import { sanitizeRedirectPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: `${APP_TEXT.loginTitle} — ${APP_TEXT.brandName}`,
  description: APP_TEXT.loginSubtitle,
};

async function LoginCard({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const resolved = await searchParams;
  const nextPath = sanitizeRedirectPath(resolved.next);
  const hasAuthError = Boolean(resolved.error);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-dialog-title"
      className="relative z-10 flex w-full flex-col gap-6 rounded-t-[20px] border border-border bg-card px-6 pt-3 pb-8 text-card-foreground shadow-[0_-4px_24px_rgba(17,17,17,0.12)] sm:max-w-[420px] sm:rounded-2xl sm:p-6 sm:shadow-[0_12px_36px_rgba(17,17,17,0.14)]"
    >
      <div className="flex justify-center sm:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>

      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <h1
            id="login-dialog-title"
            className="text-2xl leading-[30px] font-bold tracking-[-0.3px] text-foreground"
          >
            {APP_TEXT.loginTitle}
          </h1>
          <p className="text-base leading-6 text-secondary-text">{APP_TEXT.loginSubtitle}</p>
        </div>

        <Link
          href={nextPath}
          aria-label={APP_TEXT.closeLabel}
          className="-mt-1 -mr-2 inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors duration-150 hover:bg-muted"
        >
          <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </header>

      {hasAuthError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-error/25 bg-error-tint px-4 py-3 text-sm font-medium text-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{APP_TEXT.authErrorDefault}</span>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-3">
        <GoogleLoginButton nextPath={nextPath} />

        <p className="text-center text-xs leading-4 font-semibold tracking-[0.2px] text-secondary-text">
          {APP_TEXT.loginReassurance}
        </p>
      </div>
    </section>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <main className="relative flex flex-1 w-full items-end justify-center overflow-hidden bg-background sm:items-center sm:p-6">
      {/* Dimmed Batam Map Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
        >
          <rect width="1440" height="900" fill="#F3F3F1" />
          <path
            d="M0 0H1440V160C1300 180 1160 140 1000 166C840 192 720 212 560 186C380 158 190 200 0 180V0Z"
            fill="#E6E9EC"
          />
          <rect x="120" y="250" width="220" height="140" rx="8" fill="#ECECE9" />
          <rect x="380" y="240" width="240" height="150" rx="8" fill="#ECECE9" />
          <rect x="660" y="248" width="220" height="142" rx="8" fill="#ECECE9" />
          <rect x="920" y="244" width="260" height="146" rx="8" fill="#ECECE9" />
          <rect x="380" y="420" width="240" height="150" rx="10" fill="#E7ECE9" />
          <path
            d="M0 400H1440M0 590H1440M360 180V900M640 180V900M900 170V900"
            stroke="#E5E6E3"
            strokeWidth="6"
          />
          <path
            d="M-20 220C240 210 480 206 720 214C960 222 1200 210 1460 202"
            stroke="#FFFFFF"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M-20 490C300 478 620 506 940 486C1140 474 1300 484 1460 494"
            stroke="#FFFFFF"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 bg-foreground/35" />
      </div>

      <Suspense
        fallback={
          <div className="relative z-10 h-64 w-full animate-pulse rounded-t-[20px] border border-border bg-card sm:max-w-[420px] sm:rounded-2xl" />
        }
      >
        <LoginCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
