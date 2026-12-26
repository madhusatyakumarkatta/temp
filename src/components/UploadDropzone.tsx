"use client";

import React, { useState, useRef, useCallback } from "react";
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
        setGeneralError(
          `Clipboard text cannot exceed ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters.`
        );
        return;
      }
      setTextContent(next);
    } catch {
      setGeneralError("Clipboard access blocked by browser. Press Ctrl+V / Cmd+V in the box.");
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

  const startUpload = async () => {
    if ((!hasText && items.length === 0) || isUploading) return;
    setIsUploading(true);
    setGeneralError(null);
    setUploadStep("Initializing drop session...");

    try {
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

      if (!targets || targets.length === 0 || status === "active") {
        onUploadComplete({
          roomId,
          shareToken,
          accessCode,
          managementToken,
          expiresAt:
            immediateExpiresAt || new Date(Date.now() + durationSeconds * 1000).toISOString(),
          durationSeconds,
          textContent: hasText ? textContent : null,
          files: [],
        });
        return;
      }

      setUploadStep("Uploading files to private storage...");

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

  const overallProgress =
    items.length > 0
      ? Math.round(items.reduce((acc, curr) => acc + curr.progress, 0) / items.length)
      : 0;

  const submitLabel =
    hasText && items.length > 0
      ? `/Share Text + ${items.length} File${items.length === 1 ? "" : "s"}`
      : hasText
        ? "/Share Clipboard"
        : `/Upload ${items.length} File${items.length === 1 ? "" : "s"}`;

  return (
    <div className="space-y-[4px]" onPaste={handleContainerPaste}>
      {/* Paired Swiss grid: Soft (16px) dark text card + Strong (48px) paper file card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[4px]">
        {/* Left: Soft 16px dark card — Clipboard Text */}
        <div className="lab-surface-dark lab-card-soft p-5 sm:p-6 flex flex-col gap-3 min-h-[300px]">
          <div className="flex items-center justify-between gap-2 font-lab-mono text-[12px]">
            <span className="text-[var(--card-fg)]">/Clipboard</span>
            <div className="flex items-center gap-[4px]">
              {textContent && !isUploading && (
                <button
                  type="button"
                  onClick={() => setTextContent("")}
                  className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]"
                >
                  /Clear
                </button>
              )}
              <button
                type="button"
                onClick={handlePasteButton}
                disabled={isUploading}
                className="lab-btn lab-btn-sm lab-btn-light"
              >
                /Paste
              </button>
            </div>
          </div>

          <textarea
            id="clipboard-text"
            name="clipboardText"
            value={textContent}
            onChange={(e) => {
              setGeneralError(null);
              setTextContent(e.target.value);
            }}
            disabled={isUploading}
            maxLength={MAX_TEXT_LENGTH}
            placeholder="Paste text, notes, links, or code here..."
            className="lab-scroll flex-1 w-full p-3 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-text)] placeholder:text-[var(--placeholder-dark)] font-lab-mono text-[13px] leading-[22px] resize-none focus:outline-none disabled:opacity-60 min-h-[180px]"
          />

          <div className="flex items-center justify-between font-lab-mono text-[12px] text-[var(--card-text)] opacity-80 tabular-nums">
            <span>{hasText ? "Ready to share" : "Optional"}</span>
            <span>
              {textContent.length.toLocaleString("en-US")} /{" "}
              {MAX_TEXT_LENGTH.toLocaleString("en-US")}
            </span>
          </div>
        </div>

        {/* Right: Strong 48px light tile — File Drop */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`lab-card-strong p-7 flex flex-col justify-between min-h-[300px] transition-all ${
            isDragging
              ? "lab-surface-accent"
              : "lab-surface-paper"
          } ${isUploading ? "pointer-events-none opacity-85" : "cursor-pointer"}`}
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

          <div className="flex items-start justify-between gap-2 font-lab-mono text-[12px]">
            <span>/Files</span>
            <span className="tabular-nums">
              {String(items.length).padStart(3, "0")} / {String(maxFilesCount).padStart(3, "0")}
            </span>
          </div>

          {items.length === 0 ? (
            <div className="py-6 space-y-2">
              <p className="font-lab-sans font-medium text-[22px] leading-[26px] tracking-[-0.005em]">
                {isDragging ? "Release to attach." : "Drop files, paste screenshots, or browse."}
              </p>
              <p className="font-lab-mono text-[12px] leading-[20px] opacity-80">
                Up to {maxFilesCount} files · {maxSingleSizeMb}MB each · {maxTotalSizeMb}MB total
              </p>
            </div>
          ) : (
            <div
              className="lab-scroll my-3 flex-1 max-h-[164px] overflow-y-auto space-y-[4px] pr-1"
              onClick={(e) => e.stopPropagation()}
            >
              {items.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-[8px] bg-[var(--card)] text-[var(--card-text)] flex items-center justify-between gap-2 font-lab-mono text-[12px]"
                >
                  <span className="truncate flex-1">{item.name}</span>
                  <span className="tabular-nums opacity-80 shrink-0">
                    {item.status === "uploading"
                      ? `${item.progress}%`
                      : item.status === "done"
                        ? "done"
                        : formatBytes(item.size)}
                  </span>
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-[var(--accent)] hover:underline cursor-pointer shrink-0 ml-1"
                      aria-label={`Remove ${item.name}`}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Concentric pill button matching the 48px outer corner */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-lab-mono text-[12px] tabular-nums opacity-80">
              {items.length > 0 ? formatBytes(totalFileBytes) : "Optional"}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className={`lab-btn lab-btn-pill ${
                isDragging ? "lab-btn-light" : "lab-btn-dark"
              }`}
            >
              /Browse
            </button>
          </div>
        </div>
      </div>

      {/* Error banner */}
      {generalError && (
        <div className="lab-card-soft bg-[var(--danger)] text-[var(--danger-fg)] px-5 py-3 font-lab-mono text-[13px] leading-[20px]">
          ! {generalError}
        </div>
      )}

      {/* Active upload conic gradient ring */}
      {isUploading && (
        <div className="lab-ring">
          <div className="lab-ring-inner px-5 py-4 flex flex-wrap items-center justify-between gap-3 font-lab-mono text-[13px]">
            <span>{uploadStep || "Creating drop..."}</span>
            {items.length > 0 && (
              <span className="tabular-nums text-[var(--accent)]">
                {String(overallProgress).padStart(3, "0")}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* Primary Action Strip */}
      {(hasText || items.length > 0) && !isUploading && (
        <div className="lab-surface-dark lab-card-soft px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="font-lab-mono text-[12px] text-[var(--card-text)] tabular-nums">
            {hasText && items.length > 0
              ? `Clipboard (${textContent.length.toLocaleString("en-US")} chars) + ${items.length} file${items.length === 1 ? "" : "s"} (${formatBytes(totalFileBytes)})`
              : hasText
                ? `Clipboard (${textContent.length.toLocaleString("en-US")} chars)`
                : `${items.length} file${items.length === 1 ? "" : "s"} (${formatBytes(totalFileBytes)})`}
          </span>

          <button
            type="button"
            onClick={startUpload}
            className="lab-btn lab-btn-pill lab-btn-accent"
          >
            {submitLabel}
          </button>
        </div>
      )}
    </div>
  );
}
