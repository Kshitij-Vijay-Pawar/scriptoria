import { StorySettingsPage } from "@/features/projects/components/story-settings-page";

export default async function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <StorySettingsPage projectId={projectId} />;
}
