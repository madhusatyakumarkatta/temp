"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { formatBytes, formatRemainingTime, formatDate } from "@/lib/format";
import { UploadCompletePayload } from "./UploadDropzone";
import { ClipboardTextViewer } from "./ClipboardTextViewer";

interface ShareConfirmationProps {
  payload: UploadCompletePayload;
  onReset: () => void;
}

export function ShareConfirmation({ payload, onReset }: ShareConfirmationProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedBoth, setCopiedBoth] = useState(false);
  const [copiedMgmt, setCopiedMgmt] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(payload.durationSeconds);

  useEffect(() => {
    const expiryTime = new Date(payload.expiresAt).getTime();
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiryTime - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [payload.expiresAt]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = `${origin}/r/${payload.shareToken}`;
  const manageUrl = `${origin}/manage/${payload.managementToken}?id=${payload.roomId}`;

  const copyToClipboard = async (text: string, type: "link" | "code" | "both" | "mgmt") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else if (type === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } else if (type === "both") {
        setCopiedBoth(true);
        setTimeout(() => setCopiedBoth(false), 2000);
      } else if (type === "mgmt") {
        setCopiedMgmt(true);
        setTimeout(() => setCopiedMgmt(false), 2000);
      }
    } catch {
      // Ignore
    }
  };

  const totalBytes = payload.files.reduce((acc, f) => acc + f.sizeBytes, 0);

  return (
    <div className="space-y-[4px]">
      {/* Acid yellow status banner */}
      <div className="lab-surface-yellow lab-card-soft px-5 py-3 flex flex-wrap items-center justify-between gap-2 font-lab-mono text-[13px]">
        <span>● Drop active &amp; verified · expires {formatDate(payload.expiresAt)}</span>
        <span className="tabular-nums">{formatRemainingTime(remainingSeconds)}</span>
      </div>

      {/* Paired share cards: Soft dark (link) + Strong accent (code) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[4px]">
        {/* Direct Share URL */}
        <div className="lab-surface-dark lab-card-soft p-6 flex flex-col justify-between gap-5 min-h-[220px]">
          <div className="flex items-center justify-between font-lab-mono text-[12px] text-[var(--card-text)]">
            <span>/Share URL</span>
            <span>001 / 002</span>
          </div>

          <input
            type="text"
            readOnly
            value={shareUrl}
            className="w-full px-3 py-2.5 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-text)] font-lab-mono text-[12px] focus:outline-none select-all"
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                copyToClipboard(
                  `temp Clipboard Share\nLink: ${shareUrl}\nAccess Code: ${payload.accessCode}\nExpires: ${formatDate(payload.expiresAt)}`,
                  "both"
                )
              }
              className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]"
            >
              {copiedBoth ? "Copied Both" : "/Copy Both"}
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(shareUrl, "link")}
              className="lab-btn lab-btn-light"
            >
              {copiedLink ? "Copied" : "/Copy Link"}
            </button>
          </div>
        </div>

        {/* Access Code */}
        <div className="lab-surface-accent lab-card-strong p-7 flex flex-col justify-between gap-5 min-h-[220px]">
          <div className="flex items-center justify-between font-lab-mono text-[12px]">
            <span>/Access Code</span>
            <span>002 / 002</span>
          </div>

          <div className="font-lab-display text-[34px] sm:text-[42px] leading-none tracking-tight select-all tabular-nums">
            {payload.accessCode}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-lab-mono text-[12px] opacity-85">Enter at /retrieve</span>
            <button
              type="button"
              onClick={() => copyToClipboard(payload.accessCode, "code")}
              className="lab-btn lab-btn-pill lab-btn-dark"
            >
              {copiedCode ? "Copied" : "/Copy"}
            </button>
          </div>
        </div>
      </div>

      {/* Shared text preview */}
      {payload.textContent && (
        <ClipboardTextViewer
          text={payload.textContent}
          title="/Shared Text"
          maxHeightClass="max-h-56"
        />
      )}

      {/* Attached files summary */}
      {payload.files.length > 0 && (
        <div className="lab-surface-paper lab-card-soft p-5 sm:p-6 space-y-3 font-lab-mono">
          <div className="flex items-center justify-between text-[12px]">
            <span>/Files ({String(payload.files.length).padStart(3, "0")})</span>
            <span className="tabular-nums">{formatBytes(totalBytes)}</span>
          </div>
          <div className="space-y-[4px]">
            {payload.files.map((file) => (
              <div
                key={file.id}
                className="px-3 py-2 rounded-[8px] bg-[var(--card)] text-[var(--card-text)] flex items-center justify-between gap-3 text-[12px]"
              >
                <span className="truncate">{file.filename}</span>
                <span className="tabular-nums shrink-0 opacity-80">
                  {formatBytes(file.sizeBytes)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Private Creator Management Link */}
      <div className="lab-surface-dark lab-card-soft p-5 sm:p-6 space-y-3 font-lab-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--accent)]">/Private Delete Link — do not share</span>
        </div>
        <input
          type="text"
          readOnly
          value={manageUrl}
          className="w-full px-3 py-2 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-text)] text-[12px] select-all focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onReset}
            className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]"
          >
            /New Drop
          </button>
          <div className="flex items-center gap-[4px]">
            <button
              type="button"
              onClick={() => copyToClipboard(manageUrl, "mgmt")}
              className="lab-btn lab-btn-light"
            >
              {copiedMgmt ? "Copied" : "/Copy"}
            </button>
            <Link
              href={`/manage/${payload.managementToken}?id=${payload.roomId}`}
              className="lab-btn lab-btn-danger"
            >
              /Delete
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
