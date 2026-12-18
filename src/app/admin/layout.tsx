import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { fetchAdminQueueCounts } from "@/lib/admin-queries";
import { getCurrentUserProfile } from "@/lib/auth";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `${APP_TEXT.adminPanelTitle} — ${APP_TEXT.brandName}`,
  robots: { index: false, follow: false },
};

async function AdminAuthShell({ children }: { children: React.ReactNode }) {
  const { userId, profile } = await getCurrentUserProfile();
  if (!userId) {
    redirect("/login?next=/admin/places");
  }
  if (profile?.role !== "admin") {
    redirect("/");
  }

  const supabase = await createClient();
  const counts = await fetchAdminQueueCounts(supabase);

  return (
    <div className="flex flex-col gap-5">
      <AdminNav counts={counts} />
      {children}
    </div>
  );
}

function AdminLayoutSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        <div className="h-11 w-40 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-11 w-44 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-11 w-32 animate-pulse rounded-xl border border-border bg-card" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
      <div>
        <Link
          href="/"
          className="-ml-2 inline-flex min-h-[48px] items-center gap-2 rounded-md px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>{APP_TEXT.backToMap}</span>
        </Link>
      </div>

      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" strokeWidth={2} aria-hidden="true" />
          <h1 className="text-2xl leading-[30px] font-bold tracking-[-0.3px] text-foreground">
            {APP_TEXT.adminPanelTitle}
          </h1>
        </div>
        <p className="text-sm leading-5 text-secondary-text">{APP_TEXT.adminPanelSubtitle}</p>
      </header>

      <Suspense fallback={<AdminLayoutSkeleton />}>
        <AdminAuthShell>{children}</AdminAuthShell>
      </Suspense>
    </main>
  );
}
