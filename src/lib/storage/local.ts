import crypto from "crypto";
import fs from "fs";
import path from "path";
import { StorageDriver, UploadTarget } from "./types";
import { signStorageAction } from "../crypto";

export const LOCAL_STORAGE_DIR = path.resolve(process.cwd(), ".storage_data");

export function isValidLocalStorageKey(key: string): boolean {
  if (!key || key.length > 512) return false;
  if (!key.startsWith("drops/")) return false;
  if (key.includes("\0") || key.includes("\\") || key.includes("..")) return false;
  return true;
}

export function resolveLocalStoragePath(key: string): string {
  if (!isValidLocalStorageKey(key)) {
    throw new Error("Invalid storage key.");
  }
  // Hash key to a fixed-length hex filename to prevent collisions and path traversal
  const hashedName = crypto.createHash("sha256").update(key).digest("hex");
  const resolved = path.resolve(LOCAL_STORAGE_DIR, hashedName);
  if (!resolved.startsWith(LOCAL_STORAGE_DIR + path.sep)) {
    throw new Error("Resolved storage path escapes storage root.");
  }
  return resolved;
}

export class LocalStorageDriver implements StorageDriver {
  private baseDir: string;

  constructor() {
    this.baseDir = LOCAL_STORAGE_DIR;
    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  async createUploadUrl(
    key: string,
    contentType: string,
    _sizeBytes: number,
    expiresInSeconds: number = 900
  ): Promise<UploadTarget> {
    if (!isValidLocalStorageKey(key)) {
      throw new Error("Invalid storage key.");
    }
    const encodedKey = encodeURIComponent(key);
    const { exp, sig } = signStorageAction("upload", key, expiresInSeconds);

    return {
      uploadUrl: `/api/storage/upload/${encodedKey}?exp=${exp}&sig=${sig}`,
      storageKey: key,
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
    };
  }

  async createDownloadUrl(
    key: string,
    filename: string,
    maxExpiresInSeconds: number
  ): Promise<string> {
    if (!isValidLocalStorageKey(key)) {
      throw new Error("Invalid storage key.");
    }
    const effectiveExpiry = Math.max(10, Math.min(maxExpiresInSeconds, 300));
    const encodedKey = encodeURIComponent(key);
    const encodedName = encodeURIComponent(filename);
    const { exp, sig } = signStorageAction("download", key, effectiveExpiry);

    return `/api/storage/file/${encodedKey}?name=${encodedName}&exp=${exp}&sig=${sig}`;
  }

  async verifyObject(
    key: string,
    expectedSize?: number
  ): Promise<{ exists: boolean; sizeBytes?: number }> {
    try {
      const filePath = resolveLocalStoragePath(key);
      const stat = await fs.promises.stat(filePath);
      if (expectedSize !== undefined && stat.size !== expectedSize) {
        return { exists: false, sizeBytes: stat.size };
      }
      return { exists: true, sizeBytes: stat.size };
    } catch {
      return { exists: false };
    }
  }

  async deleteObjects(keys: string[]): Promise<{ deleted: string[]; failed: string[] }> {
    const deleted: string[] = [];
    const failed: string[] = [];

    for (const key of keys) {
      try {
        const filePath = resolveLocalStoragePath(key);
        if (fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
        deleted.push(key);
      } catch (err) {
        console.error(`Failed to delete local object ${key}:`, err);
        failed.push(key);
      }
    }

    return { deleted, failed };
  }

  async getFileBuffer(key: string): Promise<Buffer> {
    const filePath = resolveLocalStoragePath(key);
    return fs.promises.readFile(filePath);
  }

  async saveFile(key: string, buffer: Buffer): Promise<void> {
    const filePath = resolveLocalStoragePath(key);
    await fs.promises.writeFile(filePath, buffer);
  }
}
