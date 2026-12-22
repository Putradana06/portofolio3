"use client";

import React, { useEffect, useRef, useState } from "react";
import FrostedGlassCanvas from "./FrostedGlassCanvas";
import Navbar, { type Lang } from "./Navbar";

const HERO_COPY = {
  id: {
    eyebrow:
      "JUNIOR FULL-STACK DEVELOPER  ·  MAHASISWA TEKNIK INFORMATIKA — INSTIKI",
    headline: ["Sistem yang aman", "bekerja tenang di", "balik layar."],
    bio: "Halo, saya Putradaana — mahasiswa Teknik Informatika di INSTIKI yang mendalami cara kerja arsitektur backend serta penguatan keamanan aplikasi web.",
    primaryCta: "DOWNLOAD CV",
    secondaryCta: "LIHAT PROYEK",
    easterEggCta: "JANGAN DITEKAN",
    instructions:
      "GERAKKAN KURSOR  ·  TEKAN UNTUK MENYENTUH KACA  ·  SCROLL UNTUK MENJELAJAH",
    inkHint:
      "KLIK ATAU SERET DI KACA UNTUK MENINGGALKAN JEJAK & CORETAN TINTA",
    clearGlass: "BERSIHKAN KACA",
  },
  en: {
    eyebrow:
      "JUNIOR FULL-STACK DEVELOPER  ·  INFORMATICS ENGINEERING — INSTIKI",
    headline: ["Secure systems", "work quietly on", "the other side."],
    bio: "Hi, I'm Putradaana — an Informatics Engineering student at INSTIKI dedicated to understanding backend architecture and hardening web security.",
    primaryCta: "DOWNLOAD CV",
    secondaryCta: "LIHAT PROYEK",
    easterEggCta: "JANGAN DITEKAN",
    instructions:
      "MOVE TO MEET THE HAND  ·  PRESS TO TOUCH THE GLASS  ·  SCROLL TO EXPLORE",
    inkHint: "CLICK OR DRAG ACROSS THE GLASS TO STAMP & SMEAR INK",
    clearGlass: "BERSIHKAN KACA",
  },
} as const;

export default function HeroSection() {
  const [lang, setLang] = useState<Lang>("id");
  const [inkMode, setInkMode] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [clearSignal, setClearSignal] = useState(0);

  // Interactive states for "JANGAN DITEKAN"
  const [isDangerHovered, setIsDangerHovered] = useState(false);
  const [isDangerPressed, setIsDangerPressed] = useState(false);
  const [isRedFlashing, setIsRedFlashing] = useState(false);
  const [suppressCyanUntilLeave, setSuppressCyanUntilLeave] = useState(false);

  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const copy = HERO_COPY[lang];

  const triggerRedFlash = () => {
    setIsRedFlashing(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setIsRedFlashing(false);
      flashTimerRef.current = null;
    }, 210);
  };

  const handleDangerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    setIsDangerPressed(true);
    triggerRedFlash();
  };

  const handleDangerRelease = () => {
    if (!isDangerPressed) return;
    setIsDangerPressed(false);
    // Unlock Ink Mode on release & immediately revert button to default neutral style
    setInkMode(true);
    setSuppressCyanUntilLeave(true);
  };

  const handleDangerClick = () => {
    // Keyboard / fallback activation support
    setInkMode(true);
    setIsDangerPressed(false);
    setSuppressCyanUntilLeave(true);
  };

  const handleClearGlass = () => {
    setClearSignal((prev) => prev + 1);
    setHasInk(false);
    setInkMode(false);
    // Reset any residual button highlight
    setIsDangerHovered(false);
    setIsDangerPressed(false);
    setIsRedFlashing(false);
    setSuppressCyanUntilLeave(false);
  };

  const showCyanHighlight = isDangerHovered && !suppressCyanUntilLeave;

  return (
    <section
      id="top"
      className="satin-glass-surface relative flex min-h-svh w-full flex-col justify-between overflow-hidden select-none"
    >
      {/* Unified Ink + Live Blurred Hand Canvas (z-20, mix-blend-mode: difference) */}
      <FrostedGlassCanvas
        inkMode={inkMode}
        clearSignal={clearSignal}
        onInkStamped={() => setHasInk(true)}
      />

      {/* Top Editorial Navbar (crisp black text beneath z-20 difference layer) */}
      <Navbar
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "id" ? "en" : "id"))}
      />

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
              href="/cv-putradaana.pdf"
              download="CV-Putradaana.pdf"
              data-hand-target="point"
              data-no-stamp="true"
              className="inline-flex h-11 items-center justify-center border border-[#111214] bg-[#111214] px-5 font-mono text-[10px] tracking-[0.22em] text-[#f3f4f5] uppercase transition-colors duration-200 hover:border-[#262930] hover:bg-[#262930]"
            >
              {copy.primaryCta}
            </a>

            {/* Secondary Outlined CTA: LIHAT PROYEK */}
            <a
              href="#projects"
              data-hand-target="point"
              data-no-stamp="true"
              className="inline-flex h-11 items-center justify-center border border-[#111214]/45 bg-transparent px-5 font-mono text-[10px] tracking-[0.22em] text-[#111214] uppercase transition-colors duration-200 hover:border-[#111214] hover:bg-[#111214] hover:text-[#f3f4f5]"
            >
              {copy.secondaryCta}
            </a>

            {/* Isolated High-Contrast Button: JANGAN DITEKAN */}
            <button
              type="button"
              data-hand-target="danger"
              data-no-stamp="true"
              onPointerEnter={() => {
                setIsDangerHovered(true);
                setSuppressCyanUntilLeave(false);
              }}
              onPointerLeave={() => {
                setIsDangerHovered(false);
                setIsDangerPressed(false);
                setSuppressCyanUntilLeave(false);
              }}
              onPointerDown={handleDangerPointerDown}
              onPointerUp={handleDangerRelease}
              onClick={handleDangerClick}
              className={`relative z-30 isolate inline-flex h-11 cursor-pointer items-center justify-center overflow-hidden border px-5 font-mono text-[10px] tracking-[0.22em] uppercase transition-all duration-150 ${
                isDangerPressed ? "scale-[0.96]" : "scale-100"
              } ${
                showCyanHighlight
                  ? "border-[#18e2c0] bg-[#18e2c0] font-medium text-[#061c18] shadow-[0_0_20px_rgba(24,226,192,0.28)]"
                  : "border-[#b86b6b]/55 bg-[#eceeef]/85 text-[#964343] backdrop-blur-[2px]"
              } ${
                isRedFlashing
                  ? "ring-1 ring-[#e11d48]/70"
                  : ""
              }`}
            >
              {/* Brief ~200ms crimson-red left-edge flash on mousedown */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-[#e11d48] via-[#e11d48]/45 to-transparent transition-opacity duration-150 ${
                  isRedFlashing ? "opacity-100" : "opacity-0"
                }`}
              />
              <span className="relative z-10">{copy.easterEggCta}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Hairline Micro-Bar */}
      <div className="relative w-full border-t border-b border-[#111214]/[0.13]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-3 sm:px-10 lg:px-14">
          <p className="font-mono text-[9.5px] tracking-[0.22em] text-[#25282c] uppercase sm:text-[10px]">
            {inkMode ? copy.inkHint : copy.instructions}
          </p>

          <div className="flex items-center gap-5">
            {hasInk && (
              <button
                type="button"
                data-hand-target="point"
                data-no-stamp="true"
                onClick={handleClearGlass}
                className="relative z-30 cursor-pointer font-mono text-[9.5px] font-medium tracking-[0.22em] text-[#111214] uppercase underline underline-offset-4 transition-opacity hover:opacity-65 sm:text-[10px]"
              >
                {copy.clearGlass}
              </button>
            )}

            <a
              href="https://github.com/Putradana06"
              target="_blank"
              rel="noopener noreferrer"
              data-hand-target="point"
              data-no-stamp="true"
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
