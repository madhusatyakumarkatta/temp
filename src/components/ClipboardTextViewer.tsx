"use client";

import React, { useState } from "react";
import { formatBytes } from "@/lib/format";

interface ClipboardTextViewerProps {
  text: string;
  title?: string;
  maxHeightClass?: string;
}

export function ClipboardTextViewer({
  text,
  title = "/Clipboard",
  maxHeightClass = "max-h-96",
}: ClipboardTextViewerProps) {
  const [copied, setCopied] = useState(false);
  const byteSize = new TextEncoder().encode(text).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore
      }
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "temp-clipboard.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="lab-surface-dark lab-card-soft p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 font-lab-mono">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className="text-[14px] text-[var(--card-fg)]">{title}</span>
          <span className="text-[12px] text-[var(--card-text)] opacity-80 tabular-nums">
            {text.length.toLocaleString("en-US")} chars · {formatBytes(byteSize)}
          </span>
        </div>

        <div className="flex items-center gap-[4px] shrink-0">
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]"
            title="Download as .txt"
          >
            /.txt
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className={`lab-btn lab-btn-sm ${
              copied ? "lab-surface-yellow" : "lab-btn-light"
            }`}
          >
            {copied ? "Copied" : "/Copy"}
          </button>
        </div>
      </div>

      <pre
        className={`lab-scroll p-4 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-text)] text-[13px] sm:text-[14px] font-lab-mono whitespace-pre-wrap break-words overflow-y-auto ${maxHeightClass} leading-[22px] select-text`}
      >
        {text}
      </pre>
    </div>
  );
}
