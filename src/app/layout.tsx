import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LabChrome } from "@/components/LabChrome";
import localFont from "next/font/local";
import "./globals.css";

const labMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-lab-mono",
  display: "swap",
});

const labSans = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "400 600",
  variable: "--font-lab-sans",
  display: "swap",
});

const labDisplay = localFont({
  src: "./fonts/doto-latin.woff2",
  weight: "600 800",
  variable: "--font-lab-display",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "temp — Ephemeral Online Clipboard & File Drop",
  description:
    "Paste text or drop files to share temporarily without accounts or tracking. Everything expires automatically and wipes from storage.",
  keywords: [
    "online clipboard",
    "temporary text sharing",
    "temporary file sharing",
    "ephemeral storage",
    "no account upload",
  ],
  authors: [{ name: "temp" }],
};

// Apply saved theme (or default dark between 19:00 and 07:00) before paint to prevent flash
const themeInitScript = `(function(){try{var s=localStorage.getItem("temp-theme");var t=s==="dark"||s==="light"?s:((new Date()).getHours()>=19||(new Date()).getHours()<7?"dark":"light");document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${labMono.variable} ${labSans.variable} ${labDisplay.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <LabChrome />

        <main className="flex-1 flex flex-col pt-[76px]">{children}</main>

        <footer className="lab-container pt-[96px] pb-[24px]">
          <div className="border-t border-[var(--rule-strong)] pt-[16px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-lab-mono text-[14px] leading-[24px]">
            <span>©2026 temp</span>
            <div className="flex items-center gap-6">
              <Link href="/retrieve" className="hover:underline underline-offset-4">
                Retrieve
              </Link>
              <Link href="/privacy" className="hover:underline underline-offset-4">
                Privacy
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
