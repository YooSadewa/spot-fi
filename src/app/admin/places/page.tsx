import { connection } from "next/server";
import { PendingPlacesQueue } from "@/components/admin/pending-places-queue";
import { fetchPendingPlaces } from "@/lib/admin-queries";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPlacesPage() {
  await connection();
  const supabase = await createClient();
  const pendingPlaces = await fetchPendingPlaces(supabase);

  return <PendingPlacesQueue initialPlaces={pendingPlaces} />;
}
