import { connection } from "next/server";
import { ReportsQueue } from "@/components/admin/reports-queue";
import { fetchAdminReports } from "@/lib/admin-queries";
import { createClient } from "@/lib/supabase/server";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();
  const { status } = await searchParams;
  const activeFilter = status === "all" ? "all" : "open";

  const supabase = await createClient();
  const reports = await fetchAdminReports(supabase, activeFilter);

  return <ReportsQueue initialReports={reports} activeFilter={activeFilter} />;
}
