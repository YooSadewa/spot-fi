import { connection } from "next/server";
import { PendingConfirmationsQueue } from "@/components/admin/pending-confirmations-queue";
import { fetchPendingConfirmations } from "@/lib/admin-queries";
import { createClient } from "@/lib/supabase/server";

export default async function AdminConfirmationsPage() {
  await connection();
  const supabase = await createClient();
  const items = await fetchPendingConfirmations(supabase);

  return <PendingConfirmationsQueue initialItems={items} />;
}
