import { ScriptReviewWorkspace } from "@/features/collaboration/components/script-review-workspace";

export default async function ProjectReviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ScriptReviewWorkspace projectId={projectId} />;
}
