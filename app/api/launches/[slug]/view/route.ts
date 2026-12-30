import { NextResponse } from "next/server";
import { incrementLaunchView } from "@/lib/social/launch.service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const viewCount = await incrementLaunchView(slug);
    if (viewCount === null) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }
    return NextResponse.json({ viewCount });
  } catch {
    return NextResponse.json(
      { error: "Failed to record view" },
      { status: 500 },
    );
  }
}
