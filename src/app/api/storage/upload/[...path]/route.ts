import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { env } from "@/lib/env";
import { verifyStorageAction } from "@/lib/crypto";
import {
  isValidLocalStorageKey,
  LOCAL_STORAGE_DIR,
  resolveLocalStoragePath,
} from "@/lib/storage/local";

export async function PUT(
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
    if (!verifyStorageAction("upload", rawKey, exp, sig)) {
      return NextResponse.json({ error: "Invalid or expired upload signature." }, { status: 403 });
    }

    const maxBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;
    const declaredLength = req.headers.get("content-length");
    if (declaredLength) {
      const parsedLen = parseInt(declaredLength, 10);
      if (!isNaN(parsedLen) && parsedLen > maxBytes) {
        return NextResponse.json(
          { error: `File exceeds maximum size of ${env.MAX_FILE_SIZE_MB}MB.` },
          { status: 413 }
        );
      }
    }

    const arrayBuffer = await req.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) {
      return NextResponse.json(
        { error: `File exceeds maximum size of ${env.MAX_FILE_SIZE_MB}MB.` },
        { status: 413 }
      );
    }

    if (!fs.existsSync(LOCAL_STORAGE_DIR)) {
      fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
    }

    const filePath = resolveLocalStoragePath(rawKey);
    await fs.promises.writeFile(filePath, Buffer.from(arrayBuffer));

    return new NextResponse(null, { status: 200 });
  } catch (err: any) {
    console.error("Local storage upload error:", err);
    return NextResponse.json({ error: "Failed to store file." }, { status: 500 });
  }
}
