"use client";

import React, { useState, use, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function ManageContent({ token }: { token: string }) {
  const searchParams = useSearchParams();
  const roomIdFromQuery = searchParams.get("id") || "";

  const [roomId, setRoomId] = useState(roomIdFromQuery);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const handleDelete = async () => {
    if (!roomId) {
      setError("Drop ID is required to process deletion.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ managementToken: token }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to delete drop.");
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Deletion failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 lab-container pt-4 space-y-6">
      <h1
        className="lab-display-in font-lab-display font-extrabold leading-[0.9] transition-colors duration-500"
        style={{
          fontSize: "clamp(48px, 12vw, 112px)",
          color: "var(--accent)",
        }}
      >
        {success ? "wiped" : "delete"}
      </h1>

      {success ? (
        <div className="lab-surface-dark lab-card-strong p-8 max-w-xl space-y-5">
          <div className="inline-flex px-3 py-1 rounded-[8px] lab-surface-yellow font-lab-mono text-[12px]">
            ● permanently deleted
          </div>
          <p className="font-lab-sans font-medium text-[22px] leading-[28px] text-[var(--card-fg)]">
            All associated text, files, and metadata have been wiped immediately.
          </p>
          <Link href="/" className="lab-btn lab-btn-pill lab-btn-light">
            /Return to temp
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[4px]">
          <div className="lab-surface-yellow lab-card-soft p-6 sm:p-8 flex flex-col justify-between gap-4 min-h-[220px]">
            <span className="font-lab-mono text-[12px]">! Irreversible Action</span>
            <p className="font-lab-sans font-medium text-[20px] leading-[26px]">
              Once deleted, recipient links and access codes stop working instantly.
            </p>
            <span className="font-lab-mono text-[12px]">
              Stored objects and records cannot be recovered.
            </span>
          </div>

          <div className="lab-surface-dark lab-card-strong p-7 sm:p-8 flex flex-col justify-between gap-5 min-h-[220px] font-lab-mono">
            {!roomIdFromQuery && (
              <div className="space-y-2">
                <label className="text-[12px] text-[var(--card-text)]">/Drop ID</label>
                <input
                  type="text"
                  placeholder="Enter Drop UUID"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="w-full h-[40px] px-3 rounded-[8px] bg-[var(--card-inner)] text-[var(--card-fg)] text-[12px] focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="px-4 py-2 rounded-[8px] bg-[var(--danger)] text-[var(--danger-fg)] text-[12px]">
                ! {error}
              </div>
            )}

            <label className="flex items-start gap-3 text-[13px] leading-[20px] text-[var(--card-text)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#c85a32] cursor-pointer"
              />
              <span>I confirm permanent deletion of this drop and all its files.</span>
            </label>

            <div className="flex items-center justify-between gap-2">
              <Link href="/" className="lab-btn lab-btn-sm lab-btn-outline text-[var(--card-text)]">
                /Cancel
              </Link>
              <button
                type="button"
                onClick={handleDelete}
                disabled={!confirmed || loading || !roomId}
                className="lab-btn lab-btn-pill lab-btn-danger"
              >
                {loading ? "Wiping..." : "/Delete Drop"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ManagePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const resolvedParams = use(params);
  return (
    <Suspense
      fallback={
        <div className="flex-1 lab-container pt-12 font-lab-mono text-[14px]">
          Loading...
        </div>
      }
    >
      <ManageContent token={resolvedParams.token} />
    </Suspense>
  );
}
