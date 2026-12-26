"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { formatBytes, formatRemainingTime } from "@/lib/format";
import { ClipboardTextViewer } from "@/components/ClipboardTextViewer";

interface DropFile {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
}

interface DropData {
  id: string;
  readToken: string;
  expiresAt: string;
  remainingSeconds: number;
  textContent?: string | null;
  totalBytes: number;
  fileCount: number;
  files: DropFile[];
}

function RetrieveContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code") || "";

  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DropData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const handleSubmit = async (e?: React.FormEvent, codeToUse?: string) => {
    if (e) e.preventDefault();
    const targetCode = (codeToUse || code).trim().toUpperCase();
    if (!targetCode) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/rooms/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: targetCode }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body.error || "Invalid access code, or this drop has expired."
        );
      }

      const dropData: DropData = await res.json();
      setData(dropData);
      setRemainingSeconds(dropData.remainingSeconds);
    } catch (err: any) {
      setError(err.message || "Failed to verify access code.");
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      handleSubmit(undefined, initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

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
    if (!data) return;
    try {
      setDownloadingId(file.id);
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(data.readToken)}/download`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId: file.id }),
        }
      );

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to authorize download.");
      }

      const { downloadUrl } = await res.json();
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = file.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      alert(err.message || "Download failed.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadZip = async () => {
    if (!data) return;
    try {
      setIsZipping(true);
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(data.readToken)}/zip`
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to generate ZIP archive.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `temp-${data.id.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "ZIP download failed.");
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="flex-1 lab-container pt-4 space-y-6">
      <div className="space-y-2">
        <h1
          className="lab-display-in font-lab-display font-extrabold leading-[0.9] transition-colors duration-500"
          style={{
            fontSize: "clamp(48px, 12vw, 120px)",
            color: "var(--accent)",
          }}
        >
          retrieve
        </h1>
        <p className="lab-large max-w-[40ch]">
          Enter the 8-character code shared with you to unlock clipboard text and files.
        </p>
      </div>

      {/* Paired Code Entry + Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[4px]">
        <form
          onSubmit={handleSubmit}
          className="lab-surface-dark lab-card-soft p-6 sm:p-8 flex flex-col justify-between gap-5 min-h-[220px]"
        >
          <div className="flex items-center justify-between font-lab-mono text-[12px] text-[var(--card-text)]">
            <span>/Access Code</span>
            <span>005 tries / 5m</span>
          </div>

          <input
            id="retrieve-access-code"
            name="accessCode"
            type="text"
            placeholder="7K9P-M2XQ"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={loading}
            className="w-full h-[52px] px-4 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-fg)] placeholder:text-[var(--placeholder-dark)] font-lab-mono text-[20px] tracking-[0.16em] text-center uppercase focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />

          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]">
              /Home
            </Link>
            <button
              type="submit"
              disabled={loading || !code.trim()}
              className="lab-btn lab-btn-pill lab-btn-accent"
            >
              {loading ? "Verifying..." : "/Unlock"}
            </button>
          </div>
        </form>

        <div className="lab-surface-paper lab-card-strong p-7 sm:p-8 flex flex-col justify-between gap-5 min-h-[220px]">
          <div className="font-lab-mono text-[12px]">/Note</div>
          <p className="font-lab-sans font-medium text-[20px] leading-[26px]">
            Codes stop working the exact second the timer expires.
          </p>
          <p className="font-lab-mono text-[12px] leading-[20px] opacity-80">
            Rate-limited to 5 attempts per 5 minutes to block brute-force guessing.
          </p>
        </div>
      </div>

      {error && (
        <div className="lab-card-soft bg-[var(--danger)] text-[var(--danger-fg)] px-5 py-3 font-lab-mono text-[13px]">
          ! {error}
        </div>
      )}

      {/* Unlocked Content */}
      {data && (
        <div className="space-y-[4px]">
          <div className="lab-surface-yellow lab-card-soft px-5 py-3 flex flex-wrap items-center justify-between gap-2 font-lab-mono text-[13px]">
            <span>
              ● Authorized ·{" "}
              {data.textContent && data.files.length > 0
                ? `clipboard + ${data.files.length} file${data.files.length === 1 ? "" : "s"}`
                : data.textContent
                  ? "clipboard text"
                  : `${data.files.length} file${data.files.length === 1 ? "" : "s"}`}{" "}
              · {formatBytes(data.totalBytes)}
            </span>
            <span className="tabular-nums">{formatRemainingTime(remainingSeconds)}</span>
          </div>

          {data.textContent && (
            <ClipboardTextViewer text={data.textContent} maxHeightClass="max-h-72" />
          )}

          {data.files.length > 0 && (
            <div className="lab-surface-paper lab-card-soft p-5 sm:p-6 space-y-4 font-lab-mono">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px]">
                  /Files ({String(data.files.length).padStart(3, "0")})
                </span>
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isZipping}
                  className="lab-btn lab-btn-sm lab-btn-pill lab-btn-dark"
                >
                  {isZipping ? "Zipping..." : "/Download ZIP"}
                </button>
              </div>

              <div className="space-y-[4px]">
                {data.files.map((file) => (
                  <div
                    key={file.id}
                    className="px-4 py-3 rounded-[8px] bg-[var(--card)] text-[var(--card-text)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] truncate">{file.filename}</p>
                      <p className="text-[11px] opacity-70 tabular-nums">
                        {formatBytes(file.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(file)}
                      disabled={downloadingId === file.id}
                      className="lab-btn lab-btn-sm lab-btn-light shrink-0"
                    >
                      {downloadingId === file.id ? "..." : "/Get"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RetrievePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 lab-container pt-12 font-lab-mono text-[14px]">
          Loading...
        </div>
      }
    >
      <RetrieveContent />
    </Suspense>
  );
}
