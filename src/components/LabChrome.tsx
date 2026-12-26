"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

function PixelSunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 9 9" fill="currentColor" aria-hidden="true">
      <rect x="4" y="0" width="1.2" height="1.2" rx="0.6" />
      <rect x="4" y="7.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="0" y="4" width="1.2" height="1.2" rx="0.6" />
      <rect x="7.8" y="4" width="1.2" height="1.2" rx="0.6" />
      <rect x="1.2" y="1.2" width="1.2" height="1.2" rx="0.6" />
      <rect x="6.6" y="1.2" width="1.2" height="1.2" rx="0.6" />
      <rect x="1.2" y="6.6" width="1.2" height="1.2" rx="0.6" />
      <rect x="6.6" y="6.6" width="1.2" height="1.2" rx="0.6" />
      <rect x="3" y="3" width="3" height="3" rx="1.5" />
    </svg>
  );
}

function PixelMoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 9 9" fill="currentColor" aria-hidden="true">
      <rect x="4" y="1" width="1.2" height="1.2" rx="0.6" />
      <rect x="2.2" y="1.9" width="1.2" height="1.2" rx="0.6" />
      <rect x="1.5" y="3.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="2.2" y="5.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="4" y="6.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="6" y="6.2" width="1.2" height="1.2" rx="0.6" />
      <rect x="6.8" y="4.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="4.6" y="2.8" width="1.2" height="1.2" rx="0.6" />
      <rect x="4.6" y="4.8" width="1.2" height="1.2" rx="0.6" />
    </svg>
  );
}

function PixelMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
      <rect x="0" y="0" width="2" height="2" rx="1" />
      <rect x="3" y="0" width="2" height="2" rx="1" />
      <rect x="6" y="0" width="2" height="2" rx="1" />
      <rect x="3" y="3" width="2" height="2" rx="1" />
      <rect x="3" y="6" width="2" height="2" rx="1" />
    </svg>
  );
}

const MENU_ITEMS = [
  { href: "/", label: "/New Drop" },
  { href: "/retrieve", label: "/Retrieve" },
  { href: "/privacy", label: "/Privacy" },
];

export function LabChrome() {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const current =
      document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    setTheme(current);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("temp-theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      <div className="lab-blur-top" aria-hidden="true" />

      {/* Minimal fixed top-left mark */}
      <div className="fixed top-0 left-0 z-40 p-5 pointer-events-none">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 h-10 px-3 rounded-[8px] bg-[var(--pill)] text-[var(--pill-fg)] shadow-[inset_0_0_0_1px_var(--rule)] font-lab-mono text-[14px] leading-none transition-shadow duration-200 hover:shadow-[inset_0_0_0_1px_var(--rule),inset_0_0_0_999px_rgba(250,247,242,0.1)]"
          aria-label="temp home"
        >
          <span className="text-[var(--accent)] transition-colors duration-500">
            <PixelMark />
          </span>
          <span>/temp</span>
        </Link>
      </div>

      {/* Signature fixed top-right theme pill + /Menu dropdown */}
      <div ref={containerRef} className="fixed top-0 right-0 z-40 p-5 pointer-events-none">
        <div className="flex items-center gap-[4px] pointer-events-auto">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="relative w-[64px] h-[40px] rounded-full bg-[var(--pill)] shadow-[inset_0_0_0_1px_var(--rule)] cursor-pointer transition-shadow duration-200 hover:shadow-[inset_0_0_0_1px_var(--rule-strong),inset_0_0_0_999px_rgba(250,247,242,0.08)]"
          >
            <span
              className="absolute top-[4px] w-[32px] h-[32px] rounded-full flex items-center justify-center transition-all duration-[450ms]"
              style={{
                left: mounted && theme === "dark" ? "4px" : "28px",
                backgroundColor: "var(--accent)",
                color: "var(--on-accent)",
                transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
              }}
            >
              {mounted && theme === "dark" ? <PixelMoonIcon /> : <PixelSunIcon />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="lab-btn lab-btn-dark px-4"
          >
            {menuOpen ? "Close" : "/Menu"}
          </button>
        </div>

        {menuOpen && (
          <nav
            aria-label="Main menu"
            className="lab-menu-pop pointer-events-auto mt-[4px] ml-auto min-w-[216px] p-[8px] rounded-[16px] bg-[var(--pill)] text-[var(--pill-fg)] shadow-[inset_0_0_0_1px_var(--rule)] font-lab-mono"
          >
            <div className="flex flex-col">
              {MENU_ITEMS.map((item, idx) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`lab-menu-item flex items-center justify-between px-4 py-2 rounded-[8px] text-[14px] leading-[24px] transition-colors ${
                      active
                        ? "bg-[var(--pill-hover)] text-[var(--card-fg)]"
                        : "hover:bg-[var(--pill-hover)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span
                        className="w-2 h-2 rounded-[2px]"
                        style={{ backgroundColor: "var(--accent)" }}
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            <hr className="border-0 border-t border-[var(--pill-hover)] my-[4px] mx-4" />

            <div
              style={{ animationDelay: `${MENU_ITEMS.length * 45}ms` }}
              className="lab-menu-item flex items-center justify-between gap-3 px-4 py-2 text-[12px] text-[var(--card-text)]"
            >
              <span>Paste. Drop. Expire.</span>
              <span
                className="w-6 h-6 rounded-[4px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--on-accent)",
                }}
                aria-hidden="true"
              >
                <PixelMark />
              </span>
            </div>
          </nav>
        )}
      </div>
    </>
  );
}
