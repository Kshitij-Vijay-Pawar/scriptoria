import { TrackersWorkspace } from "@/features/trackers/components/trackers-workspace";

export default async function ProjectTrackersPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <TrackersWorkspace projectId={projectId} />;
}
