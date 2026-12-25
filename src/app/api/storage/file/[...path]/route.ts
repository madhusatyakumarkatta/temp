import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { env } from "@/lib/env";
import { verifyStorageAction } from "@/lib/crypto";
import { sanitizeFilename } from "@/lib/security";
import { isValidLocalStorageKey, resolveLocalStoragePath } from "@/lib/storage/local";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  if (env.STORAGE_DRIVER !== "local") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    const { path: pathSegments } = await params;
    if (!pathSegments || pathSegments.length === 0) {
      return NextResponse.json({ error: "Storage key required." }, { status: 400 });
    }

    const rawKey = pathSegments.join("/");
    if (!isValidLocalStorageKey(rawKey)) {
      return NextResponse.json({ error: "Invalid storage key." }, { status: 400 });
    }

    const exp = req.nextUrl.searchParams.get("exp");
    const sig = req.nextUrl.searchParams.get("sig");
    if (!verifyStorageAction("download", rawKey, exp, sig)) {
      return NextResponse.json({ error: "Invalid or expired download link." }, { status: 403 });
    }

    const filePath = resolveLocalStoragePath(rawKey);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const rawFilename = req.nextUrl.searchParams.get("name") || "download";
    const safeFilename = sanitizeFilename(rawFilename);
    const asciiFallback = safeFilename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const fileBuffer = await fs.promises.readFile(filePath);

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
        "Content-Length": fileBuffer.byteLength.toString(),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err: any) {
    console.error("Local storage download error:", err);
    return NextResponse.json({ error: "Failed to download file." }, { status: 500 });
  }
}
