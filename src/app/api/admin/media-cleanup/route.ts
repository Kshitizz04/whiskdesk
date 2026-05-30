import { NextRequest, NextResponse } from "next/server";

import { runPendingMediaCleanup } from "@/lib/media/cleanup";

export async function POST(request: NextRequest) {
  const cleanupSecret = process.env.MEDIA_CLEANUP_SECRET;

  if (!cleanupSecret) {
    return NextResponse.json({ error: "Media cleanup is not configured." }, { status: 503 });
  }

  if (request.headers.get("authorization") !== `Bearer ${cleanupSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limitParam = request.nextUrl.searchParams.get("limit");
  const limit = limitParam ? Number(limitParam) : undefined;

  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
    return NextResponse.json({ error: "Limit must be a positive integer." }, { status: 400 });
  }

  const result = await runPendingMediaCleanup(limit);

  return NextResponse.json({ status: "ok", ...result });
}
