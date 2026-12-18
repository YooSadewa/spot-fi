"use client";

import { Flag, Inbox, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminQueueCounts } from "@/lib/admin-queries";
import { APP_TEXT } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function AdminNav({ counts }: { counts: AdminQueueCounts }) {
  const pathname = usePathname();

  const items = [
    {
      href: "/admin/places",
      label: APP_TEXT.adminNavPlaces,
      count: counts.pendingPlaces,
      icon: Inbox,
    },
    {
      href: "/admin/confirmations",
      label: APP_TEXT.adminNavConfirmations,
      count: counts.pendingConfirmations,
      icon: RefreshCw,
    },
    {
      href: "/admin/reports",
      label: APP_TEXT.adminNavReports,
      count: counts.openReports,
      icon: Flag,
    },
  ];

  return (
    <nav aria-label={APP_TEXT.adminPanelTitle} className="flex flex-wrap gap-2">
      {items.map((item) => {
        const active = pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors",
              active
                ? "border-primary bg-accent-tint text-primary"
                : "border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{item.label}</span>
            <span
              className={cn(
                "inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold",
                active ? "bg-primary text-primary-foreground" : "bg-muted text-secondary-text",
              )}
            >
              {item.count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
