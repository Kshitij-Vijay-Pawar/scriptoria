import { ExportCenter } from "@/features/export/components/export-center";

export default async function ProjectExportsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ExportCenter projectId={projectId} />;
}
