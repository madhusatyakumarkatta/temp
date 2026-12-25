import { NextRequest, NextResponse } from "next/server";
import { runCleanupWorker } from "@/lib/cleanup";
import { env } from "@/lib/env";
import { timingSafeMatch, hashToken } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  try {
    // Authenticate strictly via Authorization: Bearer header (never query params, which leak to edge/access logs)
    const authHeader = req.headers.get("authorization");
    let providedSecret = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      providedSecret = authHeader.slice(7).trim();
    }

    if (!providedSecret) {
      return NextResponse.json({ error: "Unauthorized. Bearer secret required." }, { status: 401 });
    }

    // Compare hash with timing safe match against CLEANUP_SECRET or Vercel's automatic CRON_SECRET
    const providedHash = hashToken(providedSecret);
    const expectedHash = hashToken(env.CLEANUP_SECRET);
    const vercelCronHash = process.env.CRON_SECRET ? hashToken(process.env.CRON_SECRET) : null;

    const isAuthorized =
      timingSafeMatch(providedHash, expectedHash) ||
      (vercelCronHash !== null && timingSafeMatch(providedHash, vercelCronHash));

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden. Invalid secret." }, { status: 403 });
    }

    const summary = await runCleanupWorker();

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      summary,
    });
  } catch (error: any) {
    console.error("Error executing cleanup cron job:", error);
    return NextResponse.json(
      { error: "Cleanup worker encountered an error." },
      { status: 500 }
    );
  }
}

// Keep GET for Vercel Cron, which sends Authorization: Bearer <CRON_SECRET> automatically
export async function GET(req: NextRequest) {
  return POST(req);
}
