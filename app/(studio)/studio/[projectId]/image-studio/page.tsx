import { ImageStudioWorkspace } from "@/features/visuals/image-studio/components/image-studio-workspace";
import { AiGate } from "@/features/ai/components/ai-gate";

export default async function ProjectImageStudioPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <AiGate>
      <ImageStudioWorkspace projectId={projectId} />
    </AiGate>
  );
}
