import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { rooms, files } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { hashToken, verifyEphemeralToken } from "@/lib/crypto";
import { getStorageDriver } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/security";
import JSZip from "jszip";

const MAX_ZIP_BYTES = 100 * 1024 * 1024; // 100 MB cap to prevent in-memory OOM

function getUniqueZipName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const ext = path.extname(name);
  const base = path.basename(name, ext);
  let i = 2;
  let candidate = `${base} (${i})${ext}`;
  while (used.has(candidate)) {
    i++;
    candidate = `${base} (${i})${ext}`;
  }
  used.add(candidate);
  return candidate;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`zip:${ip}`, 15, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "ZIP download rate limit exceeded. Please wait a minute." },
        { status: 429 }
      );
    }

    const { id: token } = await params;
    if (!token) {
      return NextResponse.json({ error: "Access token is required." }, { status: 400 });
    }

    const db = await getDb();
    const storage = getStorageDriver();

    let targetRoomId: string | null = null;

    // Check ephemeral token first
    const ephemeralCheck = verifyEphemeralToken(token);
    if (ephemeralCheck.valid && ephemeralCheck.roomId) {
      targetRoomId = ephemeralCheck.roomId;
    } else {
      const tokenHash = hashToken(token);
      const [foundRoom] = await db
        .select({ id: rooms.id })
        .from(rooms)
        .where(eq(rooms.shareTokenHash, tokenHash));
      if (foundRoom) {
        targetRoomId = foundRoom.id;
      }
    }

    if (!targetRoomId) {
      return NextResponse.json(
        { error: "Invalid access token or drop has expired." },
        { status: 404 }
      );
    }

    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, targetRoomId));

    if (!room) {
      return NextResponse.json(
        { error: "Drop does not exist or has expired." },
        { status: 404 }
      );
    }

    const now = new Date();
    // Mandatory expiry check
    if (room.status !== "active" || now >= room.expiresAt) {
      return NextResponse.json(
        { error: "This drop has expired and is no longer accessible." },
        { status: 410 }
      );
    }

    const roomFiles = await db
      .select()
      .from(files)
      .where(eq(files.roomId, room.id));

    if (roomFiles.length === 0 && !room.textContent) {
      return NextResponse.json({ error: "No files or text available to package." }, { status: 404 });
    }

    const totalSize =
      (room.textContent ? Buffer.byteLength(room.textContent, "utf8") : 0) +
      roomFiles.reduce((acc: number, f: any) => acc + Number(f.sizeBytes || 0), 0);

    if (totalSize > MAX_ZIP_BYTES) {
      return NextResponse.json(
        { error: "Drop exceeds the 100MB ZIP limit. Please download files individually." },
        { status: 413 }
      );
    }

    const zip = new JSZip();
    const usedNames = new Set<string>();

    if (room.textContent) {
      zip.file(getUniqueZipName("clipboard.txt", usedNames), room.textContent);
    }

    for (const f of roomFiles) {
      const fileBuffer = await storage.getFileBuffer(f.storageKey);
      zip.file(getUniqueZipName(f.originalFilename, usedNames), fileBuffer);
    }

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    const shortId = room.id.slice(0, 8);
    const filename = `temp-${shortId}.zip`;

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": zipBuffer.byteLength.toString(),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    console.error("Error generating zip bundle:", error);
    return NextResponse.json(
      { error: "Failed to generate ZIP archive." },
      { status: 500 }
    );
  }
}
