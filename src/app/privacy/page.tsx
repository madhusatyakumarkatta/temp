import React from "react";
import Link from "next/link";

export const metadata = {
  title: "Privacy & Deletion Policy — temp",
  description:
    "How temp handles clipboard and file retention, cryptographic access, Supabase Storage isolation, automatic deletion, and infrastructure boundaries.",
};

const SECTIONS = [
  {
    id: "001",
    title: "What We Collect (and Never Collect)",
    body: "No accounts, names, emails, phone numbers, tracking pixels, or analytics cookies. Only transient operational data: optional clipboard text, sanitized file names, file sizes, MIME types, keyed token hashes, and the UTC expiry timestamp.",
  },
  {
    id: "002",
    title: "Cryptographic Access Architecture",
    body: "Raw share tokens, access codes, and management tokens are never stored in plain text. Only keyed HMAC-SHA256 hashes are persisted, verified with constant-time comparisons. Row-Level Security (RLS) denies direct public reads.",
  },
  {
    id: "003",
    title: "Strict Server-Side Expiry Enforcement",
    body: "Expiration is enforced strictly by the server clock in UTC. The exact moment a drop expires, every retrieval and download endpoint returns HTTP 410 Gone. Signed download URLs are short-lived (max 300s) and bounded by remaining drop lifetime.",
  },
  {
    id: "004",
    title: "Private Cloud Storage",
    body: "Files live in a private Supabase Storage bucket (temp-files) with public read/write disabled. Transfers use TLS and narrowly scoped, short-lived signed upload and download URLs.",
  },
  {
    id: "005",
    title: "Automated Cleanup & Deletion",
    body: "A scheduled cleanup worker revokes expired and abandoned sessions, deletes storage objects via the Storage API, removes database rows and token hashes, and retries transient failures with exponential backoff.",
  },
  {
    id: "006",
    title: "Honest Infrastructure Boundaries",
    body: "While temp permanently deletes active data from databases and storage buckets on expiry or early deletion, cloud providers (Supabase, AWS, Vercel) keep short-term edge logs and disaster-recovery backups under standard retention policies.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex-1 lab-container pt-4 space-y-10">
      <div className="space-y-4">
        <h1
          className="lab-display-in font-lab-display font-extrabold leading-[0.9] transition-colors duration-500"
          style={{
            fontSize: "clamp(48px, 12vw, 120px)",
            color: "var(--accent)",
          }}
        >
          privacy
        </h1>
        <div className="md:ml-[46%] max-w-[36ch] space-y-3">
          <p className="lab-large">
            Collect less. Store temporarily. Delete reliably.
          </p>
          <Link href="/" className="lab-btn lab-btn-sm lab-btn-dark">
            /Back to temp
          </Link>
        </div>
      </div>

      <div className="border-t border-[var(--rule-strong)]">
        {SECTIONS.map((s) => (
          <div
            key={s.id}
            className="border-b border-[var(--rule-strong)] py-6 grid grid-cols-1 md:grid-cols-[120px_1fr] gap-3 md:gap-6 font-lab-mono"
          >
            <span className="text-[12px] tabular-nums opacity-75">{s.id}</span>
            <div className="space-y-2 max-w-[65ch]">
              <h2 className="font-lab-sans font-medium text-[20px] leading-[26px] text-[var(--large-fg)]">
                {s.title}
              </h2>
              <p className="text-[13px] leading-[22px] opacity-85">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
