"use client";

import React, { useState } from "react";
import AboutSection from "./AboutSection";
import ContactSection from "./ContactSection";
import FrostedGlassCanvas from "./FrostedGlassCanvas";
import HeroSection from "./HeroSection";
import type { Lang } from "./Navbar";
import ProjectsSection from "./ProjectsSection";

export default function PortfolioClient() {
  const [lang, setLang] = useState<Lang>("id");

  const handleToggleLang = () => {
    setLang((prev) => (prev === "id" ? "en" : "id"));
  };

  return (
    <main
      onDragStart={(e) => e.preventDefault()}
      className="relative flex min-h-svh flex-col"
    >
      {/* Page-wide Live 3D Frosted-Glass Hand Layer (z-20, mix-blend-mode: difference) */}
      <FrostedGlassCanvas />

      {/* Section 1: Hero & Navbar */}
      <HeroSection lang={lang} onToggleLang={handleToggleLang} />

      {/* Section 2: About Me, Lakeside Portrait & 3 Engineering Pillars */}
      <AboutSection lang={lang} />

      {/* Section 3: Projects & PT Central Saga Collaboration Showcase */}
      <ProjectsSection lang={lang} />

      {/* Section 4: Direct Contact, Gmail Form & Editorial Footer */}
      <ContactSection lang={lang} />
    </main>
  );
}
