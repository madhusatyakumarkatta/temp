import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { rooms, files } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { hashToken, timingSafeMatch } from "@/lib/crypto";
import { getStorageDriver } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/security";

const uuidSchema = z.string().uuid();
const completeSchema = z.object({
  managementToken: z.string().min(16),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`room_complete:${ip}`, 30, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait before trying again." },
        { status: 429 }
      );
    }

    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid room id." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid management token is required to finalize upload." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const storage = getStorageDriver();

    const [room] = await db.select().from(rooms).where(eq(rooms.id, id));

    if (!room) {
      return NextResponse.json({ error: "Drop session not found." }, { status: 404 });
    }

    const providedHash = hashToken(parsed.data.managementToken);
    if (!timingSafeMatch(providedHash, room.managementTokenHash)) {
      return NextResponse.json(
        { error: "Invalid management token. Finalization unauthorized." },
        { status: 403 }
      );
    }

    if (room.status !== "pending") {
      return NextResponse.json(
        { error: "Drop is already finalized or no longer active." },
        { status: 400 }
      );
    }

    const roomFiles = await db.select().from(files).where(eq(files.roomId, room.id));

    if (roomFiles.length === 0) {
      return NextResponse.json(
        { error: "No files found for this drop session." },
        { status: 400 }
      );
    }

    // Verify each file physically in storage, including exact declared byte size
    const missingFiles: string[] = [];
    for (const f of roomFiles) {
      const check = await storage.verifyObject(f.storageKey, f.sizeBytes);
      if (!check.exists) {
        missingFiles.push(f.originalFilename);
      }
    }

    if (missingFiles.length > 0) {
      return NextResponse.json(
        {
          error: "Upload verification failed. Some files were missing or did not match the declared size.",
          missingFiles,
        },
        { status: 400 }
      );
    }

    // Calculate official expiry strictly using server clock in UTC
    const now = Date.now();
    const expiresAt = new Date(now + room.durationSeconds * 1000);

    // Activate room and mark files uploaded
    await db
      .update(rooms)
      .set({
        status: "active",
        expiresAt,
      })
      .where(eq(rooms.id, room.id));

    await db
      .update(files)
      .set({ status: "uploaded" })
      .where(eq(files.roomId, room.id));

    return NextResponse.json({
      success: true,
      status: "active",
      expiresAt: expiresAt.toISOString(),
      durationSeconds: room.durationSeconds,
    });
  } catch (error: any) {
    console.error("Error finalizing room upload:", error);
    return NextResponse.json(
      { error: "Failed to finalize drop upload." },
      { status: 500 }
    );
  }
}
