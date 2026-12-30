import { VersionHistoryWorkspace } from "@/features/versioning/components/version-history-workspace";

export default async function ProjectHistoryPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <VersionHistoryWorkspace projectId={projectId} />;
}
