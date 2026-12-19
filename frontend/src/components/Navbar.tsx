"use client";

import React from "react";

export type Lang = "id" | "en";

interface NavbarProps {
  lang: Lang;
  onToggleLang: () => void;
}

const NAV_COPY = {
  id: {
    links: [
      { label: "TENTANG", href: "#about" },
      { label: "KEAHLIAN", href: "#skills" },
      { label: "PROYEK", href: "#projects" },
      { label: "KONTAK", href: "#contact" },
    ],
    cta: "DOWNLOAD CV",
  },
  en: {
    links: [
      { label: "ABOUT", href: "#about" },
      { label: "BACKEND & SEC", href: "#skills" },
      { label: "PROJECTS", href: "#projects" },
      { label: "CONTACT", href: "#contact" },
    ],
    cta: "DOWNLOAD CV",
  },
} as const;

export default function Navbar({ lang, onToggleLang }: NavbarProps) {
  const copy = NAV_COPY[lang];

  return (
    <header className="relative w-full border-b border-[#111214]/[0.13]">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6 sm:px-10 lg:px-14">
        {/* Left: Wide-tracked editorial brand mark */}
        <a
          href="#top"
          data-hand-target="point"
          className="font-mono text-[11px] font-medium tracking-[0.36em] text-[#111214] uppercase transition-opacity hover:opacity-70"
        >
          PUTRADAANA
        </a>

        {/* Center: Minimalist section links */}
        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {copy.links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              data-hand-target="point"
              className="font-mono text-[10px] tracking-[0.22em] text-[#1c1e22] uppercase transition-opacity hover:opacity-60"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Campus status pill, ID/EN switch & Download CV */}
        <div className="flex items-center gap-4 sm:gap-5">
          <span className="hidden items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-[#1c1e22] uppercase sm:inline-flex">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#111214]" />
            INSTIKI
          </span>

          <button
            type="button"
            data-hand-target="point"
            data-no-stamp="true"
            onClick={onToggleLang}
            aria-label="Switch language"
            className="cursor-pointer font-mono text-[10px] tracking-[0.2em] text-[#111214] uppercase transition-opacity hover:opacity-70"
          >
            <span
              className={
                lang === "id"
                  ? "font-semibold underline underline-offset-4"
                  : "opacity-50"
              }
            >
              ID
            </span>
            <span className="mx-1 opacity-35">/</span>
            <span
              className={
                lang === "en"
                  ? "font-semibold underline underline-offset-4"
                  : "opacity-50"
              }
            >
              EN
            </span>
          </button>

          <a
            href="/cv-putradaana.pdf"
            download="CV-Putradaana.pdf"
            data-hand-target="point"
            data-no-stamp="true"
            className="border border-[#111214]/45 bg-transparent px-3.5 py-2 font-mono text-[10px] tracking-[0.22em] text-[#111214] uppercase transition-colors duration-200 hover:border-[#111214] hover:bg-[#111214] hover:text-[#f3f4f5] sm:px-4"
          >
            {copy.cta}
          </a>
        </div>
      </div>
    </header>
  );
}
