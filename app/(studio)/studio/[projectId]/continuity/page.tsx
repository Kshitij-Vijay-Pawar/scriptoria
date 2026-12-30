import { ContinuityDashboard } from "@/features/continuity/components/continuity-dashboard";

export default async function ProjectContinuityPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ContinuityDashboard projectId={projectId} />;
}
