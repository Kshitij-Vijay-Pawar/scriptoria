import { ConversationsWorkspace } from "@/features/ai/conversations/components/conversations-workspace";

export default async function ProjectConversationsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ConversationsWorkspace projectId={projectId} />;
}
