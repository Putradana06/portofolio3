"use client";

import React, { useState } from "react";
import AboutSection from "./AboutSection";
import FrostedGlassCanvas from "./FrostedGlassCanvas";
import HeroSection from "./HeroSection";
import type { Lang } from "./Navbar";
import SkillsSection from "./SkillsSection";

export default function PortfolioClient() {
  const [lang, setLang] = useState<Lang>("id");
  const [inkMode, setInkMode] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [clearSignal, setClearSignal] = useState(0);

  const handleToggleLang = () => {
    setLang((prev) => (prev === "id" ? "en" : "id"));
  };

  const handleClearGlass = () => {
    setClearSignal((prev) => prev + 1);
    setHasInk(false);
    setInkMode(false);
  };

  return (
    <main
      onDragStart={(e) => e.preventDefault()}
      className="relative flex min-h-svh flex-col"
    >
      {/* Page-wide Live 3D Frosted-Glass Hand + Page-Locked Ink Layer (z-20, mix-blend-mode: difference) */}
      <FrostedGlassCanvas
        inkMode={inkMode}
        clearSignal={clearSignal}
        onInkStamped={() => setHasInk(true)}
      />

      {/* Section 1: Hero & Navbar */}
      <HeroSection
        lang={lang}
        onToggleLang={handleToggleLang}
        inkMode={inkMode}
        hasInk={hasInk}
        onActivateInkMode={() => setInkMode(true)}
        onClearGlass={handleClearGlass}
      />

      {/* Section 2: About Me, Lakeside Portrait & 3 Engineering Pillars */}
      <AboutSection lang={lang} />

      {/* Section 3: Skills, 10-Technology Matrix & 4-Stage Security Workflow */}
      <SkillsSection lang={lang} />
    </main>
  );
}
