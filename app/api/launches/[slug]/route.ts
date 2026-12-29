import { NextResponse } from "next/server";
import { getLaunchBySlug } from "@/lib/social/launch.service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const result = await getLaunchBySlug(slug);
    if (!result) {
      return NextResponse.json({ error: "Launch not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to load launch" },
      { status: 500 },
    );
  }
}
