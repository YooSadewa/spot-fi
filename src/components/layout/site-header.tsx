import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { HeaderAuth, HeaderAuthSkeleton } from "@/components/layout/header-auth";
import { APP_TEXT } from "@/lib/constants";

export function SiteHeader() {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
      <Link
        href="/"
        className="inline-flex min-h-[48px] items-center gap-2 text-foreground transition-opacity duration-150 hover:opacity-80"
      >
        <Image
          src="/images/logo-pin.png"
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 object-contain"
          priority
        />
        <span className="text-xl leading-[26px] font-semibold tracking-[-0.2px] text-foreground">
          {APP_TEXT.brandName}
        </span>
      </Link>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          href="/places/new"
          aria-label={APP_TEXT.addSpot}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground transition-all duration-150 hover:opacity-90 active:scale-[0.99] sm:px-4"
        >
          <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          <span className="hidden whitespace-nowrap sm:inline">{APP_TEXT.addSpot}</span>
        </Link>

        <Suspense fallback={<HeaderAuthSkeleton />}>
          <HeaderAuth />
        </Suspense>
      </div>
    </header>
  );
}
