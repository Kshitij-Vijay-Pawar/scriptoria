import { BoardsWorkspace } from "@/features/boards/components/boards-workspace";

export default async function ProjectBoardsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <BoardsWorkspace projectId={projectId} />;
}
