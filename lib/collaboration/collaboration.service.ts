import "server-only";
import crypto from "node:crypto";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  profiles,
  projectCollaborators,
  projects,
  sceneReviewNotes,
  type CollaboratorRole,
} from "@/lib/db/schema";

export const MAX_COLLABORATORS = 5;

export interface CollaboratorRow {
  id: string;
  projectId: string;
  invitedEmail: string;
  role: CollaboratorRole;
  status: "pending" | "accepted" | "declined";
  inviteToken: string;
  createdAt: Date;
  acceptedAt: Date | null;
  userId: string | null;
  userName: string | null;
  userHandle: string | null;
}

export async function listProjectCollaborators(
  projectId: string,
): Promise<CollaboratorRow[]> {
  const rows = await db
    .select({
      collab: projectCollaborators,
      userName: profiles.displayName,
      userHandle: profiles.handle,
    })
    .from(projectCollaborators)
    .leftJoin(profiles, eq(projectCollaborators.userId, profiles.id))
    .where(
      and(
        eq(projectCollaborators.projectId, projectId),
        ne(projectCollaborators.status, "declined"),
      ),
    )
    .orderBy(desc(projectCollaborators.createdAt));

  return rows.map((r) => ({
    id: r.collab.id,
    projectId: r.collab.projectId,
    invitedEmail: r.collab.invitedEmail,
    role: r.collab.role,
    status: r.collab.status,
    inviteToken: r.collab.inviteToken,
    createdAt: r.collab.createdAt,
    acceptedAt: r.collab.acceptedAt,
    userId: r.collab.userId,
    userName: r.userName ?? null,
    userHandle: r.userHandle ?? null,
  }));
}

export async function inviteCollaboratorByEmail(params: {
  projectId: string;
  ownerId: string;
  ownerEmail: string;
  email: string;
  role: CollaboratorRole;
}): Promise<CollaboratorRow> {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new AuthGuardError("Email is required", 400);
  }
  if (normalizedEmail === params.ownerEmail.trim().toLowerCase()) {
    throw new AuthGuardError("You are already the owner of this story", 400);
  }

  const activeRows = await db
    .select({
      id: projectCollaborators.id,
      invitedEmail: projectCollaborators.invitedEmail,
    })
    .from(projectCollaborators)
    .where(
      and(
        eq(projectCollaborators.projectId, params.projectId),
        ne(projectCollaborators.status, "declined"),
      ),
    );

  if (activeRows.some((r) => r.invitedEmail === normalizedEmail)) {
    throw new AuthGuardError(
      "This email has already been invited to this story",
      409,
    );
  }

  if (activeRows.length >= MAX_COLLABORATORS) {
    throw new AuthGuardError(
      `Maximum of ${MAX_COLLABORATORS} collaborators allowed per story`,
      400,
    );
  }

  const [existingProfile] = await db
    .select({
      id: profiles.id,
      displayName: profiles.displayName,
      handle: profiles.handle,
    })
    .from(profiles)
    .where(eq(profiles.email, normalizedEmail))
    .limit(1);

  const inviteToken = crypto.randomBytes(20).toString("hex");

  const [created] = await db
    .insert(projectCollaborators)
    .values({
      projectId: params.projectId,
      invitedBy: params.ownerId,
      userId: existingProfile?.id ?? null,
      invitedEmail: normalizedEmail,
      role: params.role,
      status: "pending",
      inviteToken,
    })
    .returning();

  if (!created) {
    throw new AuthGuardError("Failed to create invite", 500);
  }

  return {
    id: created.id,
    projectId: created.projectId,
    invitedEmail: created.invitedEmail,
    role: created.role,
    status: created.status,
    inviteToken: created.inviteToken,
    createdAt: created.createdAt,
    acceptedAt: created.acceptedAt,
    userId: created.userId,
    userName: existingProfile?.displayName ?? null,
    userHandle: existingProfile?.handle ?? null,
  };
}

export async function updateCollaboratorRole(
  projectId: string,
  collaboratorId: string,
  role: CollaboratorRole,
) {
  const [updated] = await db
    .update(projectCollaborators)
    .set({ role })
    .where(
      and(
        eq(projectCollaborators.id, collaboratorId),
        eq(projectCollaborators.projectId, projectId),
      ),
    )
    .returning();

  if (!updated) {
    throw new AuthGuardError("Collaborator not found", 404);
  }
  return updated;
}

export async function removeCollaborator(
  projectId: string,
  collaboratorId: string,
) {
  const deleted = await db
    .delete(projectCollaborators)
    .where(
      and(
        eq(projectCollaborators.id, collaboratorId),
        eq(projectCollaborators.projectId, projectId),
      ),
    )
    .returning({ id: projectCollaborators.id });

  if (deleted.length === 0) {
    throw new AuthGuardError("Collaborator not found", 404);
  }
  return true;
}

export interface PendingInviteRow {
  id: string;
  inviteToken: string;
  projectId: string;
  projectTitle: string;
  projectFormat: string;
  role: CollaboratorRole;
  inviterName: string;
  inviterEmail: string;
  createdAt: Date;
}

export async function listPendingInvitesForEmail(
  email: string,
): Promise<PendingInviteRow[]> {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select({
      collab: projectCollaborators,
      projectTitle: projects.title,
      projectFormat: projects.format,
      inviterName: profiles.displayName,
      inviterEmail: profiles.email,
    })
    .from(projectCollaborators)
    .innerJoin(projects, eq(projectCollaborators.projectId, projects.id))
    .innerJoin(profiles, eq(projectCollaborators.invitedBy, profiles.id))
    .where(
      and(
        eq(projectCollaborators.invitedEmail, normalized),
        eq(projectCollaborators.status, "pending"),
      ),
    )
    .orderBy(desc(projectCollaborators.createdAt));

  return rows.map((r) => ({
    id: r.collab.id,
    inviteToken: r.collab.inviteToken,
    projectId: r.collab.projectId,
    projectTitle: r.projectTitle,
    projectFormat: r.projectFormat,
    role: r.collab.role,
    inviterName: r.inviterName,
    inviterEmail: r.inviterEmail,
    createdAt: r.collab.createdAt,
  }));
}

export async function respondToInvite(params: {
  token: string;
  userId: string;
  userEmail: string;
  action: "accept" | "decline";
}) {
  const [invite] = await db
    .select()
    .from(projectCollaborators)
    .where(eq(projectCollaborators.inviteToken, params.token))
    .limit(1);

  if (!invite) {
    throw new AuthGuardError("Invite not found or expired", 404);
  }

  if (invite.invitedEmail !== params.userEmail.trim().toLowerCase()) {
    throw new AuthGuardError(
      `This invite was sent to ${invite.invitedEmail}. Sign in with that email to respond.`,
      403,
    );
  }

  if (invite.status !== "pending") {
    return {
      status: invite.status,
      projectId: invite.projectId,
      role: invite.role,
    };
  }

  const nextStatus = params.action === "accept" ? "accepted" : "declined";
  const [updated] = await db
    .update(projectCollaborators)
    .set({
      userId: params.userId,
      status: nextStatus,
      acceptedAt: params.action === "accept" ? new Date() : null,
    })
    .where(eq(projectCollaborators.id, invite.id))
    .returning();

  return {
    status: updated?.status ?? nextStatus,
    projectId: invite.projectId,
    role: invite.role,
  };
}

export interface ReviewNoteRow {
  id: string;
  projectId: string;
  sceneId: string;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  lineNumber: number;
  lineExcerpt: string | null;
  content: string;
  resolved: boolean;
  createdAt: Date;
}

export async function listSceneReviewNotes(
  projectId: string,
  sceneId?: string,
): Promise<ReviewNoteRow[]> {
  const whereCond = sceneId
    ? and(
        eq(sceneReviewNotes.projectId, projectId),
        eq(sceneReviewNotes.sceneId, sceneId),
      )
    : eq(sceneReviewNotes.projectId, projectId);

  const rows = await db
    .select({
      note: sceneReviewNotes,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
    })
    .from(sceneReviewNotes)
    .innerJoin(profiles, eq(sceneReviewNotes.authorId, profiles.id))
    .where(whereCond)
    .orderBy(asc(sceneReviewNotes.lineNumber), desc(sceneReviewNotes.createdAt));

  return rows.map((r) => ({
    id: r.note.id,
    projectId: r.note.projectId,
    sceneId: r.note.sceneId,
    authorId: r.note.authorId,
    authorName: r.authorName,
    authorHandle: r.authorHandle,
    lineNumber: r.note.lineNumber,
    lineExcerpt: r.note.lineExcerpt,
    content: r.note.content,
    resolved: r.note.resolved,
    createdAt: r.note.createdAt,
  }));
}

export async function createSceneReviewNote(params: {
  projectId: string;
  sceneId: string;
  authorId: string;
  lineNumber: number;
  lineExcerpt?: string | null;
  content: string;
}): Promise<ReviewNoteRow> {
  const [created] = await db
    .insert(sceneReviewNotes)
    .values({
      projectId: params.projectId,
      sceneId: params.sceneId,
      authorId: params.authorId,
      lineNumber: Math.max(1, params.lineNumber),
      lineExcerpt: params.lineExcerpt?.trim() || null,
      content: params.content.trim(),
    })
    .returning();

  if (!created) {
    throw new AuthGuardError("Failed to save note", 500);
  }

  const [author] = await db
    .select({
      displayName: profiles.displayName,
      handle: profiles.handle,
    })
    .from(profiles)
    .where(eq(profiles.id, params.authorId))
    .limit(1);

  return {
    id: created.id,
    projectId: created.projectId,
    sceneId: created.sceneId,
    authorId: created.authorId,
    authorName: author?.displayName ?? "Collaborator",
    authorHandle: author?.handle ?? null,
    lineNumber: created.lineNumber,
    lineExcerpt: created.lineExcerpt,
    content: created.content,
    resolved: created.resolved,
    createdAt: created.createdAt,
  };
}

export async function toggleResolveReviewNote(
  projectId: string,
  noteId: string,
  resolved: boolean,
) {
  const [updated] = await db
    .update(sceneReviewNotes)
    .set({ resolved })
    .where(
      and(
        eq(sceneReviewNotes.id, noteId),
        eq(sceneReviewNotes.projectId, projectId),
      ),
    )
    .returning();

  if (!updated) {
    throw new AuthGuardError("Note not found", 404);
  }
  return updated;
}

export async function deleteReviewNote(
  projectId: string,
  noteId: string,
  userId: string,
  isOwner: boolean,
) {
  const whereCond = isOwner
    ? and(
        eq(sceneReviewNotes.id, noteId),
        eq(sceneReviewNotes.projectId, projectId),
      )
    : and(
        eq(sceneReviewNotes.id, noteId),
        eq(sceneReviewNotes.projectId, projectId),
        eq(sceneReviewNotes.authorId, userId),
      );

  const deleted = await db
    .delete(sceneReviewNotes)
    .where(whereCond)
    .returning({ id: sceneReviewNotes.id });

  if (deleted.length === 0) {
    throw new AuthGuardError("Note not found or not authorized", 404);
  }
  return true;
}
