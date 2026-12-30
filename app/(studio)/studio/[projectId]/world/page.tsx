import { WorldBuildingStudio } from "@/features/world/components/world-building-studio";

export default async function ProjectWorldPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <WorldBuildingStudio projectId={projectId} />;
}
