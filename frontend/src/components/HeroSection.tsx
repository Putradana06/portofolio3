"use client";

import React from "react";
import Navbar, { type Lang } from "./Navbar";

interface HeroSectionProps {
  lang: Lang;
  onToggleLang: () => void;
}

const HERO_COPY = {
  id: {
    eyebrow:
      "JUNIOR FULL-STACK DEVELOPER  ·  MAHASISWA TEKNIK INFORMATIKA — INSTIKI",
    headline: ["Sistem yang aman", "bekerja tenang di", "balik layar."],
    bio: "Halo, saya Putradana — mahasiswa Teknik Informatika di INSTIKI yang mendalami cara kerja arsitektur backend serta penguatan keamanan aplikasi web.",
    primaryCta: "DOWNLOAD CV",
    secondaryCta: "LIHAT PROYEK",
    instructions:
      "GERAKKAN KURSOR  ·  TEKAN UNTUK MENYENTUH KACA  ·  SCROLL UNTUK MENJELAJAH",
  },
  en: {
    eyebrow:
      "JUNIOR FULL-STACK DEVELOPER  ·  INFORMATICS ENGINEERING — INSTIKI",
    headline: ["Secure systems", "work quietly on", "the other side."],
    bio: "Hi, I'm Putradana — an Informatics Engineering student at INSTIKI dedicated to understanding backend architecture and hardening web security.",
    primaryCta: "DOWNLOAD CV",
    secondaryCta: "LIHAT PROYEK",
    instructions:
      "MOVE TO MEET THE HAND  ·  PRESS TO TOUCH THE GLASS  ·  SCROLL TO EXPLORE",
  },
} as const;

export default function HeroSection({ lang, onToggleLang }: HeroSectionProps) {
  const copy = HERO_COPY[lang];

  return (
    <section
      id="top"
      className="satin-glass-surface relative flex min-h-svh w-full flex-col justify-between select-none"
    >
      {/* Top Editorial Navbar (crisp black text beneath z-20 difference layer) */}
      <Navbar lang={lang} onToggleLang={onToggleLang} />

      {/* Main Hero Content */}
      <div className="relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between px-6 pt-12 pb-10 sm:px-10 sm:pt-16 sm:pb-12 lg:px-14 lg:pt-20 lg:pb-14">
        {/* Upper Block: Status Kicker + Sculptural 3-Line Crisp Black Headline */}
        <div className="max-w-4xl">
          <p className="font-mono text-[10px] tracking-[0.24em] text-[#1c1e22] uppercase sm:text-[11px]">
            {copy.eyebrow}
          </p>

          <h1 className="mt-6 font-sans text-[clamp(2.55rem,6.4vw,5.65rem)] leading-[1.03] font-light tracking-[-0.035em] text-[#111214] sm:mt-8">
            {copy.headline.map((line, idx) => (
              <span key={idx} className="block">
                {line}
              </span>
            ))}
          </h1>
        </div>

        {/* Lower Row: Bio Paragraph (Left) + Rectangular Action Buttons (Right) */}
        <div className="mt-14 flex flex-col justify-between gap-8 lg:mt-20 lg:flex-row lg:items-end">
          <p className="max-w-[380px] text-[14px] leading-[1.68] font-normal text-[#2e3136] sm:text-[15px]">
            {copy.bio}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Primary Solid Black CTA: DOWNLOAD CV */}
            <a
              href="/cv-putradana.pdf"
              download="CV-Putradana.pdf"
              data-hand-target="point"
              className="inline-flex h-11 items-center justify-center border border-[#111214] bg-[#111214] px-5 font-mono text-[10px] tracking-[0.22em] text-[#f3f4f5] uppercase transition-colors duration-200 hover:border-[#262930] hover:bg-[#262930]"
            >
              {copy.primaryCta}
            </a>

            {/* Secondary Outlined CTA: LIHAT PROYEK */}
            <a
              href="#projects"
              data-hand-target="point"
              className="inline-flex h-11 items-center justify-center border border-[#111214]/45 bg-transparent px-5 font-mono text-[10px] tracking-[0.22em] text-[#111214] uppercase transition-colors duration-200 hover:border-[#111214] hover:bg-[#111214] hover:text-[#f3f4f5]"
            >
              {copy.secondaryCta}
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Hairline Micro-Bar */}
      <div className="relative w-full border-t border-b border-[#111214]/[0.13]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-3 sm:px-10 lg:px-14">
          <p className="font-mono text-[9.5px] tracking-[0.22em] text-[#25282c] uppercase sm:text-[10px]">
            {copy.instructions}
          </p>

          <div className="flex items-center gap-5">
            <a
              href="https://github.com/Putradana06"
              target="_blank"
              rel="noopener noreferrer"
              data-hand-target="point"
              className="font-mono text-[9.5px] tracking-[0.22em] text-[#25282c] uppercase transition-opacity hover:opacity-65 sm:text-[10px]"
            >
              GITHUB / PUTRADANA06 ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
