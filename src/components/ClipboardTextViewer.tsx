"use client";

import React, { useState } from "react";
import { ClipboardType, Copy, Check, Download } from "lucide-react";
import { formatBytes } from "@/lib/format";

interface ClipboardTextViewerProps {
  text: string;
  title?: string;
  maxHeightClass?: string;
}

export function ClipboardTextViewer({
  text,
  title = "Clipboard Text",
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
      // Fallback for older browsers / non-HTTPS contexts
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
    <div className="bg-white border border-neutral-200 rounded-2xl shadow-xs overflow-hidden">
      <div className="px-4 sm:px-5 py-3 border-b border-neutral-100 bg-neutral-50/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardType className="w-4 h-4 text-neutral-600 shrink-0" />
          <span className="text-xs font-semibold text-neutral-900 truncate">{title}</span>
          <span className="text-[11px] text-neutral-400 shrink-0">
            {text.length.toLocaleString("en-US")} chars • {formatBytes(byteSize)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="px-2.5 py-1.5 bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download as .txt"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">.txt</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <pre
        className={`p-4 sm:p-5 text-xs sm:text-sm font-mono text-neutral-800 whitespace-pre-wrap break-words overflow-y-auto ${maxHeightClass} bg-white leading-relaxed select-text`}
      >
        {text}
      </pre>
    </div>
  );
}
