import { MapPinOff } from "lucide-react";
import Link from "next/link";
import { APP_TEXT } from "@/lib/constants";

export default function PlaceNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-border bg-card">
        <MapPinOff className="h-7 w-7 text-secondary-text" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <h1 className="mb-2 text-2xl leading-[30px] font-bold tracking-[-0.3px] text-foreground">
        {APP_TEXT.detailNotFoundTitle}
      </h1>
      <p className="mb-6 max-w-md text-base leading-6 text-secondary-text">
        {APP_TEXT.detailNotFoundDescription}
      </p>

      <Link
        href="/"
        className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity duration-150 hover:opacity-90"
      >
        {APP_TEXT.backToMap}
      </Link>
    </main>
  );
}
