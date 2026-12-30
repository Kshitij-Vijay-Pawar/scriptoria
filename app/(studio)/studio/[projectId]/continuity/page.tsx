import { ContinuityDashboard } from "@/features/continuity/components/continuity-dashboard";
import { AiGate } from "@/features/ai/components/ai-gate";

export default async function ProjectContinuityPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <AiGate>
      <ContinuityDashboard projectId={projectId} />
    </AiGate>
  );
}
