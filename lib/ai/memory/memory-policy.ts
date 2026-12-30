export type MemoryMutationKind = "add" | "update" | "remove";

export interface ExistingMemoryRecord {
  id: string;
  content: string;
  memoryType: string;
  status: string;
}

export interface MemoryMutationProposal {
  kind: MemoryMutationKind;
  targetMemoryId?: string;
  proposedContent: string;
  reason: string;
}

export interface MemoryPolicyDecision {
  decision: "auto_add" | "require_permission";
  requiresWriterApproval: boolean;
  affectedMemoryId?: string;
  description: string;
  proposedAction: MemoryMutationKind;
  reason: string;
}

/**
 * Enforces Phase 12 Section 1B Persistent AI Memory Rules:
 * - Brand-new facts are automatically added (`auto_add`).
 * - Updates or removals of existing memory entries ALWAYS require explicit
 *   writer permission (`require_permission`) with a clear description.
 */
export function evaluateMemoryMutationPolicy(
  proposal: MemoryMutationProposal,
  existingMemories: ExistingMemoryRecord[],
): MemoryPolicyDecision {
  if (proposal.kind === "add") {
    const normalized = proposal.proposedContent.trim().toLowerCase();
    const duplicate = existingMemories.find(
      (m) => m.content.trim().toLowerCase() === normalized,
    );

    if (!duplicate) {
      return {
        decision: "auto_add",
        requiresWriterApproval: false,
        description: `Automatically adding new memory fact: "${proposal.proposedContent}"`,
        proposedAction: "add",
        reason: proposal.reason,
      };
    }

    return {
      decision: "require_permission",
      requiresWriterApproval: true,
      affectedMemoryId: duplicate.id,
      description: `An existing memory ("${duplicate.content}") already covers this fact. Approve to update it with "${proposal.proposedContent}".`,
      proposedAction: "update",
      reason: proposal.reason,
    };
  }

  const target = existingMemories.find((m) => m.id === proposal.targetMemoryId);
  const existingLabel = target ? `"${target.content}"` : "an existing memory entry";

  if (proposal.kind === "remove") {
    return {
      decision: "require_permission",
      requiresWriterApproval: true,
      affectedMemoryId: target?.id ?? proposal.targetMemoryId,
      description: `AI proposes REMOVING ${existingLabel}. Reason: ${proposal.reason}`,
      proposedAction: "remove",
      reason: proposal.reason,
    };
  }

  return {
    decision: "require_permission",
    requiresWriterApproval: true,
    affectedMemoryId: target?.id ?? proposal.targetMemoryId,
    description: `AI proposes UPDATING ${existingLabel} to "${proposal.proposedContent}". Reason: ${proposal.reason}`,
    proposedAction: "update",
    reason: proposal.reason,
  };
}
