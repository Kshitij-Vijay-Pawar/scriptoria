import { ImageStudioWorkspace } from "@/features/visuals/image-studio/components/image-studio-workspace";

export default async function ProjectImageStudioPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ImageStudioWorkspace projectId={projectId} />;
}
