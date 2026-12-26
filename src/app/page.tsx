"use client";

import React, { useState } from "react";
import { ExpirySelector } from "@/components/ExpirySelector";
import { UploadDropzone, UploadCompletePayload } from "@/components/UploadDropzone";
import { ShareConfirmation } from "@/components/ShareConfirmation";
import { useRouter } from "next/navigation";

const FAQ_ITEMS = [
  {
    q: "Do I need an account or login?",
    a: "No. temp creates anonymous drops addressed strictly by an unguessable URL token and an 8-character access code. No emails, profiles, or tracking cookies.",
  },
  {
    q: "What happens when the timer hits zero?",
    a: "Access is revoked immediately on the server clock in UTC (HTTP 410 Gone). The cleanup worker then deletes database rows, token hashes, and stored files permanently.",
  },
  {
    q: "Can I share both text and files in one drop?",
    a: "Yes. Paste clipboard text, attach up to 20 files, or combine both. Recipients get one-click copy, individual file downloads, or a ZIP bundle.",
  },
  {
    q: "How are share links and codes protected?",
    a: "Raw tokens and access codes are never stored in the database — only keyed HMAC-SHA256 hashes verified with constant-time comparison and rate limits.",
  },
];

export default function HomePage() {
  const [selectedDuration, setSelectedDuration] = useState<string | number>("24h");
  const [uploadResult, setUploadResult] = useState<UploadCompletePayload | null>(null);
  const [quickCode, setQuickCode] = useState("");
  const router = useRouter();

  const handleQuickCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = quickCode.trim().toUpperCase();
    if (cleanCode) {
      router.push(`/retrieve?code=${encodeURIComponent(cleanCode)}`);
    }
  };

  return (
    <div className="flex-1">
      <div className="lab-container">
        {/* Hero */}
        {!uploadResult ? (
          <section className="pt-4 pb-12 sm:pb-16">
            <h1
              className="lab-display-in font-lab-display font-extrabold leading-[0.88] tracking-[-0.02em] select-none transition-colors duration-500"
              style={{
                fontSize: "clamp(72px, 19vw, 196px)",
                color: "var(--accent)",
              }}
            >
              temp
            </h1>

            <div className="mt-8 sm:mt-12 md:ml-[46%] max-w-[34ch] space-y-4">
              <p className="lab-large">
                Your clipboard. Your timer. No account. Paste text, drop files, or both — share by
                link or code before everything wipes.
              </p>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] lab-surface-yellow font-lab-mono text-[12px] leading-[16px] whitespace-nowrap">
                <span>●</span>
                <span>auto-deletes at expiry · zero tracking</span>
              </div>
            </div>
          </section>
        ) : (
          <section className="pt-4 pb-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h1
                className="lab-display-in font-lab-display font-extrabold leading-[0.9] select-none transition-colors duration-500"
                style={{
                  fontSize: "clamp(48px, 10vw, 112px)",
                  color: "var(--accent)",
                }}
              >
                ready
              </h1>
              <button
                type="button"
                onClick={() => setUploadResult(null)}
                className="lab-btn lab-btn-pill lab-btn-dark"
              >
                /New Drop
              </button>
            </div>
          </section>
        )}

        {/* Primary Workspace */}
        <section className="space-y-[4px]">
          {uploadResult ? (
            <ShareConfirmation
              payload={uploadResult}
              onReset={() => setUploadResult(null)}
            />
          ) : (
            <>
              <ExpirySelector
                selectedDuration={selectedDuration}
                onChange={setSelectedDuration}
              />
              <UploadDropzone
                selectedDuration={selectedDuration}
                onUploadComplete={(result) => setUploadResult(result)}
              />
            </>
          )}
        </section>

        {/* Paired Stats + Retrieve row (alternating Soft 16px / Strong 48px) */}
        {!uploadResult && (
          <section className="mt-[4px] grid grid-cols-1 md:grid-cols-2 gap-[4px]">
            {/* Left: Soft 16px dark card — Spec numbers */}
            <div className="lab-surface-dark lab-card-soft p-7 sm:p-8 flex flex-col justify-between gap-8 min-h-[220px]">
              <div className="flex items-center justify-between font-lab-mono text-[12px] text-[var(--card-text)]">
                <span>/Limits</span>
                <span>UTC clock</span>
              </div>

              <div className="grid grid-cols-3 gap-4 tabular-nums">
                <div>
                  <div className="font-lab-mono text-[28px] sm:text-[36px] leading-none text-[var(--card-fg)]">
                    100
                  </div>
                  <div className="font-lab-mono text-[11px] mt-2 opacity-75">MB / file</div>
                </div>
                <div>
                  <div className="font-lab-mono text-[28px] sm:text-[36px] leading-none text-[var(--card-fg)]">
                    020
                  </div>
                  <div className="font-lab-mono text-[11px] mt-2 opacity-75">max files</div>
                </div>
                <div>
                  <div className="font-lab-mono text-[28px] sm:text-[36px] leading-none text-[var(--card-fg)]">
                    007
                  </div>
                  <div className="font-lab-mono text-[11px] mt-2 opacity-75">days max</div>
                </div>
              </div>

              <p className="font-lab-mono text-[12px] leading-[20px] opacity-80">
                Server-enforced expiry · private bucket storage · early creator wipe
              </p>
            </div>

            {/* Right: Strong 48px accent card — Quick Code Retrieve */}
            <form
              onSubmit={handleQuickCodeSubmit}
              className="lab-surface-accent lab-card-strong p-7 sm:p-8 flex flex-col justify-between gap-6 min-h-[220px]"
            >
              <div className="flex items-center justify-between font-lab-mono text-[12px]">
                <span>/Retrieve</span>
                <span>8-char code</span>
              </div>

              <div className="space-y-3">
                <p className="font-lab-sans font-medium text-[20px] sm:text-[22px] leading-[26px]">
                  Have an access code? Unlock it directly.
                </p>
                <input
                  id="quick-access-code"
                  name="accessCode"
                  type="text"
                  placeholder="7K9P-M2XQ"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                  className="w-full h-[44px] px-4 rounded-[8px] bg-[#faf7f2] text-[#1c1917] placeholder:text-[#7c7267] font-lab-mono text-[16px] tracking-[0.14em] uppercase focus:outline-none focus:ring-2 focus:ring-[#1c1917]"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" className="lab-btn lab-btn-pill lab-btn-dark">
                  /Unlock
                </button>
              </div>
            </form>
          </section>
        )}
      </div>

      {/* Full-bleed decorative marquee band */}
      {!uploadResult && (
        <div
          className="mt-20 mb-20 overflow-hidden select-none border-y border-[var(--rule)] py-4"
          aria-hidden="true"
        >
          <div className="lab-marquee-track">
            {Array.from({ length: 8 }).map((_, i) => (
              <span
                key={i}
                className="font-lab-display font-bold text-[40px] sm:text-[64px] leading-none mx-8 transition-colors duration-500 whitespace-nowrap"
                style={{ color: "var(--accent)" }}
              >
                PASTE · DROP · EXPIRE ·
              </span>
            ))}
          </div>
        </div>
      )}

      {/* FAQ Accordion with hairline 1px rules and /show · /hide */}
      {!uploadResult && (
        <section id="faq" className="lab-container pb-4">
          <h2
            className="font-lab-display font-extrabold leading-none mb-8 transition-colors duration-500"
            style={{
              fontSize: "clamp(48px, 10vw, 96px)",
              color: "var(--accent)",
            }}
          >
            FAQ
          </h2>

          <div className="border-t border-[var(--rule-strong)]">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="lab-faq border-b border-[var(--rule-strong)] font-lab-mono"
              >
                <summary className="flex items-center justify-between gap-4 py-3 min-h-[48px] cursor-pointer text-[14px] leading-[24px] hover:opacity-70 transition-opacity">
                  <span>{item.q}</span>
                  <span className="shrink-0 text-[12px] opacity-80">
                    <span className="lab-faq-closed">/show</span>
                    <span className="lab-faq-open">/hide</span>
                  </span>
                </summary>
                <p className="pb-5 max-w-[65ch] text-[13px] leading-[22px] opacity-85">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
