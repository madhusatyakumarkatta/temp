"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { formatBytes, formatRemainingTime, formatDate } from "@/lib/format";
import { ClipboardTextViewer } from "@/components/ClipboardTextViewer";

interface DropFile {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
}

interface DropData {
  id: string;
  expiresAt: string;
  remainingSeconds: number;
  textContent?: string | null;
  totalBytes: number;
  fileCount: number;
  files: DropFile[];
}

export default function RoomRetrievalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const resolvedParams = use(params);
  const token = resolvedParams.token;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DropData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    async function fetchDrop() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`/api/rooms/${encodeURIComponent(token)}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(
            body.error || "This drop does not exist or has already expired."
          );
        }

        const dropData: DropData = await res.json();
        setData(dropData);
        setRemainingSeconds(dropData.remainingSeconds);
      } catch (err: any) {
        setError(err.message || "Failed to load drop files.");
      } finally {
        setLoading(false);
      }
    }

    if (token) {
      fetchDrop();
    }
  }, [token]);

  useEffect(() => {
    if (!data) return;

    const expiryMs = new Date(data.expiresAt).getTime();
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        setError("This drop has expired and is no longer accessible.");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [data]);

  const handleDownloadFile = async (file: DropFile) => {
    try {
      setDownloadingId(file.id);
      const res = await fetch(`/api/rooms/${encodeURIComponent(token)}/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: file.id }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to authorize file download.");
      }

      const { downloadUrl } = await res.json();
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = file.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      alert(err.message || "Could not download file.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadZip = async () => {
    try {
      setIsZipping(true);
      const res = await fetch(`/api/rooms/${encodeURIComponent(token)}/zip`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to generate ZIP archive.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `temp-${data?.id.slice(0, 8) || "files"}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "Could not download ZIP archive.");
    } finally {
      setIsZipping(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 lab-container pt-12">
        <div className="lab-ring max-w-md">
          <div className="lab-ring-inner px-6 py-5 font-lab-mono text-[14px]">
            Verifying drop availability...
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 lab-container pt-6 space-y-6">
        <h1
          className="font-lab-display font-extrabold leading-[0.9]"
          style={{
            fontSize: "clamp(44px, 10vw, 104px)",
            color: "var(--accent)",
          }}
        >
          gone
        </h1>
        <div className="lab-surface-dark lab-card-strong p-8 max-w-xl space-y-5">
          <p className="font-lab-sans font-medium text-[22px] leading-[28px] text-[var(--card-fg)]">
            {error || "This drop has expired, been deleted, or does not exist."}
          </p>
          <p className="font-lab-mono text-[12px] leading-[20px] opacity-80">
            temp automatically wipes expired files from storage to protect privacy.
          </p>
          <Link href="/" className="lab-btn lab-btn-pill lab-btn-light">
            /Back to temp
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 lab-container pt-4 space-y-[4px]">
      <div className="pb-4 space-y-2">
        <h1
          className="lab-display-in font-lab-display font-extrabold leading-[0.9] transition-colors duration-500"
          style={{
            fontSize: "clamp(44px, 10vw, 112px)",
            color: "var(--accent)",
          }}
        >
          {data.textContent && data.files.length === 0 ? "clipboard" : "shared"}
        </h1>
      </div>

      {/* Status + Live Countdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[4px]">
        <div className="lab-surface-yellow lab-card-soft p-6 flex flex-col justify-between gap-4 min-h-[140px]">
          <span className="font-lab-mono text-[12px]">● Verified Active Drop</span>
          <div className="font-lab-sans font-medium text-[20px] leading-[26px]">
            {data.textContent && data.files.length > 0
              ? `Clipboard text + ${data.files.length} file${data.files.length === 1 ? "" : "s"}`
              : data.textContent
                ? `${data.textContent.length.toLocaleString("en-US")} characters`
                : `${data.files.length} file${data.files.length === 1 ? "" : "s"}`}
          </div>
          <span className="font-lab-mono text-[12px] tabular-nums">
            {formatBytes(data.totalBytes)} · expires {formatDate(data.expiresAt)}
          </span>
        </div>

        <div className="lab-surface-dark lab-card-strong p-7 flex flex-col justify-between gap-4 min-h-[140px]">
          <span className="font-lab-mono text-[12px] text-[var(--card-text)]">/Remaining</span>
          <div className="font-lab-mono text-[28px] sm:text-[36px] leading-none text-[var(--card-fg)] tabular-nums">
            {formatRemainingTime(remainingSeconds)}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-lab-mono text-[11px] opacity-75">UTC server clock</span>
            {data.files.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={isZipping}
                className="lab-btn lab-btn-sm lab-btn-pill lab-btn-light"
              >
                {isZipping ? "Zipping..." : "/Download ZIP"}
              </button>
            )}
          </div>
        </div>
      </div>

      {data.textContent && <ClipboardTextViewer text={data.textContent} />}

      {data.files.length > 0 && (
        <div className="lab-surface-paper lab-card-soft p-5 sm:p-6 space-y-3 font-lab-mono">
          <div className="text-[12px]">
            /Files ({String(data.files.length).padStart(3, "0")})
          </div>
          <div className="space-y-[4px]">
            {data.files.map((file) => (
              <div
                key={file.id}
                className="px-4 py-3 rounded-[8px] bg-[var(--card)] text-[var(--card-text)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <h4 className="text-[13px] truncate">{file.filename}</h4>
                  <p className="text-[11px] opacity-70 tabular-nums">
                    {formatBytes(file.sizeBytes)} · {file.mimeType}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadFile(file)}
                  disabled={downloadingId === file.id}
                  className="lab-btn lab-btn-sm lab-btn-light shrink-0"
                >
                  {downloadingId === file.id ? "..." : "/Download"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
