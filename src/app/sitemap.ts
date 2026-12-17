import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { fetchApprovedPlacesForSitemap } from "@/lib/places-queries";
import { createPublicClient } from "@/lib/supabase/public";

function getBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/\/+$/, "")}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/+$/, "")}`;
  }

  return "http://localhost:3000";
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const baseUrl = getBaseUrl();
  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
  ];

  const supabase = createPublicClient();
  if (!supabase) {
    return entries;
  }

  try {
    const places = await fetchApprovedPlacesForSitemap(supabase);
    for (const place of places) {
      entries.push({
        url: `${baseUrl}/places/${place.id}`,
        lastModified: new Date(place.updated_at),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    // Keep root entry if Supabase is unreachable during build
  }

  return entries;
}
