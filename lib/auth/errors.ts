import { NextResponse } from "next/server";

export class AuthGuardError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AuthGuardError";
    this.status = status;
  }
}

export function toErrorResponse(error: unknown) {
  if (error instanceof AuthGuardError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }
  const message =
    error instanceof Error ? error.message : "Internal server error";
  const status = message === "Project not found" || message === "Scene not found" ? 404 : 500;
  return NextResponse.json({ error: message }, { status });
}
