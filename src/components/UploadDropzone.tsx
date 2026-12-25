"use client";

import React, { useState, useRef, useCallback } from "react";
import {
  UploadCloud,
  File as FileIcon,
  X,
  CheckCircle2,
  AlertCircle,
  ClipboardPaste,
  ClipboardType,
} from "lucide-react";
import { formatBytes, MAX_TEXT_LENGTH } from "@/lib/format";

export interface SelectedFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  errorMessage?: string;
}

export interface UploadCompletePayload {
  roomId: string;
  shareToken: string;
  accessCode: string;
  managementToken: string;
  expiresAt: string;
  durationSeconds: number;
  textContent?: string | null;
  files: Array<{
    id: string;
    filename: string;
    sizeBytes: number;
    mimeType: string;
  }>;
}

interface UploadDropzoneProps {
  selectedDuration: string | number;
  onUploadComplete: (payload: UploadCompletePayload) => void;
  maxFilesCount?: number;
  maxSingleSizeMb?: number;
  maxTotalSizeMb?: number;
}

export function UploadDropzone({
  selectedDuration,
  onUploadComplete,
  maxFilesCount = 20,
  maxSingleSizeMb = 100,
  maxTotalSizeMb = 500,
}: UploadDropzoneProps) {
  const [textContent, setTextContent] = useState("");
  const [items, setItems] = useState<SelectedFileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState<string>("");
  const [generalError, setGeneralError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasText = textContent.trim().length > 0;
  const totalFileBytes = items.reduce((acc, curr) => acc + curr.size, 0);
  const maxTotalBytes = maxTotalSizeMb * 1024 * 1024;
  const maxSingleBytes = maxSingleSizeMb * 1024 * 1024;

  const handleFilesAdded = useCallback(
    (newFiles: FileList | File[]) => {
      setGeneralError(null);
      const incoming = Array.from(newFiles);

      if (items.length + incoming.length > maxFilesCount) {
        setGeneralError(`Maximum of ${maxFilesCount} files allowed per drop.`);
        return;
      }

      const validItems: SelectedFileItem[] = [];
      let tempTotal = totalFileBytes;

      for (const f of incoming) {
        if (f.size > maxSingleBytes) {
          setGeneralError(
            `File "${f.name}" exceeds the maximum individual size of ${maxSingleSizeMb}MB.`
          );
          return;
        }

        if (tempTotal + f.size > maxTotalBytes) {
          setGeneralError(
            `Total drop size exceeds the maximum capacity of ${maxTotalSizeMb}MB.`
          );
          return;
        }

        tempTotal += f.size;
        validItems.push({
          id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 7)}`,
          file: f,
          name: f.name,
          size: f.size,
          type: f.type || "application/octet-stream",
          progress: 0,
          status: "pending",
        });
      }

      setItems((prev) => [...prev, ...validItems]);
    },
    [items, totalFileBytes, maxFilesCount, maxSingleBytes, maxTotalBytes, maxSingleSizeMb, maxTotalSizeMb]
  );

  const removeItem = (id: string) => {
    if (isUploading) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setGeneralError(null);
  };

  const handlePasteButton = async () => {
    setGeneralError(null);
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted) {
        setGeneralError("Your clipboard is empty or contains non-text data.");
        return;
      }
      const next = textContent ? `${textContent}\n${pasted}` : pasted;
      if (next.length > MAX_TEXT_LENGTH) {
        setGeneralError(`Clipboard text cannot exceed ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters.`);
        return;
      }
      setTextContent(next);
    } catch {
      setGeneralError("Clipboard access denied by browser. Use Ctrl+V / Cmd+V directly in the box.");
    }
  };

  const handleContainerPaste = (e: React.ClipboardEvent) => {
    if (isUploading) return;
    const pastedFiles = e.clipboardData?.files;
    if (pastedFiles && pastedFiles.length > 0) {
      e.preventDefault();
      handleFilesAdded(pastedFiles);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  // Create drop (text-only activates immediately; with files uploads directly to signed URLs)
  const startUpload = async () => {
    if ((!hasText && items.length === 0) || isUploading) return;
    setIsUploading(true);
    setGeneralError(null);
    setUploadStep("Creating secure drop session...");

    try {
      // 1. Create upload session via POST /api/rooms
      const initRes = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duration: selectedDuration,
          text: hasText ? textContent : undefined,
          files: items.map((i) => ({
            name: i.name,
            size: i.size,
            type: i.type,
          })),
        }),
      });

      if (!initRes.ok) {
        const errData = await initRes.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to initialize drop session.");
      }

      const initData = await initRes.json();
      const {
        roomId,
        shareToken,
        accessCode,
        managementToken,
        durationSeconds,
        expiresAt: immediateExpiresAt,
        status,
        files: targets,
      } = initData;

      // Text-only drop is already active — no file uploads or /complete needed
      if (!targets || targets.length === 0 || status === "active") {
        onUploadComplete({
          roomId,
          shareToken,
          accessCode,
          managementToken,
          expiresAt: immediateExpiresAt || new Date(Date.now() + durationSeconds * 1000).toISOString(),
          durationSeconds,
          textContent: hasText ? textContent : null,
          files: [],
        });
        return;
      }

      // 2. Upload each file directly to its signed URL
      setUploadStep("Transferring files directly to private storage...");

      for (let idx = 0; idx < targets.length; idx++) {
        const target = targets[idx];
        const item = items[idx];

        setItems((prev) =>
          prev.map((it, i) => (i === idx ? { ...it, status: "uploading", progress: 10 } : it))
        );

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open(target.method || "PUT", target.uploadUrl);

          if (target.headers) {
            for (const [key, val] of Object.entries(target.headers)) {
              xhr.setRequestHeader(key, val as string);
            }
          }

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percent = Math.round((event.loaded / event.total) * 100);
              setItems((prev) =>
                prev.map((it, i) => (i === idx ? { ...it, progress: percent } : it))
              );
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              setItems((prev) =>
                prev.map((it, i) =>
                  i === idx ? { ...it, progress: 100, status: "done" } : it
                )
              );
              resolve();
            } else {
              reject(new Error(`Storage error: ${xhr.status} ${xhr.statusText}`));
            }
          };

          xhr.onerror = () => {
            reject(new Error("Network error during file upload."));
          };

          xhr.send(item.file);
        });
      }

      // 3. Finalize and verify uploads via POST /api/rooms/:id/complete
      setUploadStep("Verifying uploads and activating drop...");

      const completeRes = await fetch(`/api/rooms/${roomId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ managementToken }),
      });

      if (!completeRes.ok) {
        const errData = await completeRes.json().catch(() => ({}));
        throw new Error(errData.error || "Upload verification failed on server.");
      }

      const completeData = await completeRes.json();

      onUploadComplete({
        roomId,
        shareToken,
        accessCode,
        managementToken,
        expiresAt: completeData.expiresAt,
        durationSeconds: completeData.durationSeconds,
        textContent: hasText ? textContent : null,
        files: targets.map((t: any) => ({
          id: t.id,
          filename: t.name,
          sizeBytes: t.size,
          mimeType: t.type,
        })),
      });
    } catch (err: any) {
      console.error("Upload error:", err);
      setGeneralError(err.message || "An unexpected error occurred.");
      setIsUploading(false);
      setUploadStep("");
    }
  };

  const submitLabel =
    hasText && items.length > 0
      ? `Share Clipboard & ${items.length} File${items.length === 1 ? "" : "s"} (${formatBytes(totalFileBytes)})`
      : hasText
        ? "Share Clipboard Text"
        : `Upload Drop (${formatBytes(totalFileBytes)})`;

  return (
    <div className="space-y-4" onPaste={handleContainerPaste}>
      {/* Clipboard Text Area */}
      <div className="border border-neutral-200 rounded-2xl bg-white overflow-hidden focus-within:border-neutral-400 transition-colors">
        <div className="px-4 py-2.5 bg-neutral-50/70 border-b border-neutral-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800">
            <ClipboardType className="w-4 h-4 text-neutral-600" />
            <span>Clipboard Text</span>
            <span className="font-normal text-neutral-400">(optional)</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-neutral-400 font-mono">
              {textContent.length.toLocaleString("en-US")} / {MAX_TEXT_LENGTH.toLocaleString("en-US")}
            </span>
            {textContent && !isUploading && (
              <button
                type="button"
                onClick={() => setTextContent("")}
                className="text-[11px] text-neutral-500 hover:text-neutral-900 px-1.5 py-0.5 rounded hover:bg-neutral-200/70 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handlePasteButton}
              disabled={isUploading}
              className="px-2.5 py-1 bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste
            </button>
          </div>
        </div>

        <textarea
          value={textContent}
          onChange={(e) => {
            setGeneralError(null);
            setTextContent(e.target.value);
          }}
          disabled={isUploading}
          maxLength={MAX_TEXT_LENGTH}
          rows={5}
          placeholder="Paste text, notes, links, or code snippets here — or attach files below..."
          className="w-full p-4 text-xs sm:text-sm font-mono text-neutral-800 placeholder:text-neutral-400 placeholder:font-sans focus:outline-hidden resize-y min-h-[120px] max-h-[360px] bg-white disabled:opacity-70"
        />
      </div>

      {/* Drop area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all ${
          isDragging
            ? "border-neutral-900 bg-neutral-100/70 scale-[0.99]"
            : "border-neutral-300 hover:border-neutral-400 bg-white"
        } ${isUploading ? "pointer-events-none opacity-80" : "cursor-pointer"}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFilesAdded(e.target.files);
            }
          }}
        />

        <div className="mx-auto w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 mb-3 shadow-2xs">
          <UploadCloud className="w-5 h-5" />
        </div>

        <h3 className="text-sm sm:text-base font-semibold text-neutral-900 mb-1">
          Attach files (optional) — drop, paste, or <span className="underline underline-offset-4">browse</span>
        </h3>
        <p className="text-xs text-neutral-500 max-w-sm mx-auto">
          Up to {maxFilesCount} files, {maxSingleSizeMb}MB per file, {maxTotalSizeMb}MB total.
        </p>
      </div>

      {generalError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{generalError}</span>
        </div>
      )}

      {/* Selected files list */}
      {items.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-neutral-500 border-b border-neutral-100 pb-2">
            <span className="font-medium text-neutral-800">
              Selected Files ({items.length})
            </span>
            <span>
              {formatBytes(totalFileBytes)} / {maxTotalSizeMb}MB
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1 divide-y divide-neutral-100">
            {items.map((item) => (
              <div key={item.id} className="pt-2 first:pt-0 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded bg-neutral-100 flex items-center justify-center text-neutral-500 shrink-0">
                    <FileIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-neutral-800 truncate">{item.name}</p>
                    <p className="text-[11px] text-neutral-400">{formatBytes(item.size)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === "uploading" && (
                    <span className="text-[11px] font-mono text-neutral-600">
                      {item.progress}%
                    </span>
                  )}
                  {item.status === "done" && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  )}
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeItem(item.id);
                      }}
                      className="p-1 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded transition-colors"
                      title="Remove file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {isUploading && (
            <div className="pt-2 space-y-1.5 border-t border-neutral-100">
              <div className="flex items-center justify-between text-xs text-neutral-600">
                <span>{uploadStep}</span>
              </div>
              <div className="w-full bg-neutral-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-neutral-900 h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      items.reduce((acc, curr) => acc + curr.progress, 0) /
                      (items.length || 1)
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submit Action */}
      {(hasText || items.length > 0) && !isUploading && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={startUpload}
            className="w-full sm:w-auto px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
          >
            {submitLabel}
          </button>
        </div>
      )}

      {isUploading && items.length === 0 && (
        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-600 text-center">
          {uploadStep || "Creating drop..."}
        </div>
      )}
    </div>
  );
}
