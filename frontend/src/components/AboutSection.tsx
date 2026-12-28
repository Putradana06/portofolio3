"use client";

import Image from "next/image";
import React from "react";
import type { Lang } from "./Navbar";
import { revealDelay, useSectionReveal } from "./SectionReveal";

interface AboutSectionProps {
  lang: Lang;
}

const ABOUT_COPY = {
  id: {
    sectionNumber: "01",
    sectionLabel: "TENTANG SAYA",
    sidebarTag: "PROFIL & PENDEKATAN",
    sidebarNote:
      "Berfokus pada keandalan arsitektur sisi server serta perlindungan aplikasi web modern.",
    statement: [
      "Membangun fondasi sistem",
      "yang rapi, terukur, dan",
      "tahan uji.",
    ],
    photoCaptionLeft: "PUTRADANA",
    photoCaptionRight: "BALI · INDONESIA",
    photoAlt: "Foto profil Putradana di tepi danau pegunungan Bali",
    storyParagraphs: [
      "Saya Putradana, mahasiswa Teknik Informatika di INSTIKI yang memiliki ketertarikan mendalam pada bagaimana sebuah aplikasi web bekerja di balik layar—mulai dari perancangan alur data, efisiensi API, hingga ketahanan sistem saat menangani permintaan nyata.",
      "Sebagai Junior Full-Stack Developer, saya senang menjembatani antarmuka yang bersih dengan fondasi backend yang disiplin. Fokus utama yang terus saya tekuni saat ini adalah arsitektur backend dan keamanan website: memahami celah sejak baris kode pertama ditulis agar sistem berjalan tenang dan aman.",
    ],
    factsTitle: "RINGKASAN PROFIL",
    facts: [
      { label: "PENDIDIKAN", value: "S1 Teknik Informatika — INSTIKI" },
      { label: "PERAN", value: "Junior Full-Stack Developer" },
      { label: "FOKUS UTAMA", value: "Backend Architecture & Web Security" },
      { label: "DOMISILI", value: "Bali, Indonesia" },
      {
        label: "STATUS",
        value: "Mahasiswa Aktif · Terbuka untuk Magang & Kolaborasi",
      },
    ],
    nextLinkLabel: "LIHAT PROYEK KOLABORASI ↓",
    pillarsHeader: "TIGA PILAR PENDEKATAN",
    pillars: [
      {
        num: "01",
        tag: "ARCHITECTURE",
        title: "Arsitektur Backend",
        desc: "Merancang RESTful API yang konsisten, skema database relasional yang terstruktur, serta pemisahan logika bisnis yang modular agar sistem mudah dikembangkan.",
      },
      {
        num: "02",
        tag: "SECURITY",
        title: "Keamanan Aplikasi Web",
        desc: "Menerapkan kebiasaan secure coding—validasi input ketat, autentikasi & kontrol akses berlapis, pengelolaan sesi aman, serta mitigasi risiko OWASP Top 10.",
      },
      {
        num: "03",
        tag: "INTEGRATION",
        title: "Integrasi Full-Stack",
        desc: "Menghubungkan layanan backend yang stabil dengan antarmuka frontend modern berbasis Next.js & TypeScript sehingga pengalaman pengguna tetap cepat dan presisi.",
      },
    ],
  },
  en: {
    sectionNumber: "01",
    sectionLabel: "ABOUT ME",
    sidebarTag: "PROFILE & APPROACH",
    sidebarNote:
      "Focused on dependable server-side architecture and modern web application security.",
    statement: [
      "Building clean, resilient",
      "systems designed from",
      "the inside out.",
    ],
    photoCaptionLeft: "FIG. 01 — PUTRADANA",
    photoCaptionRight: "BALI · INDONESIA",
    photoAlt: "Portrait of Putradana by a misty mountain lake in Bali",
    storyParagraphs: [
      "I'm Putradana, an Informatics Engineering student at INSTIKI fascinated by how web systems operate behind the scenes—from data modeling and API efficiency to keeping services dependable under real-world workloads.",
      "As a Junior Full-Stack Developer, I enjoy pairing clean, responsive interfaces with disciplined server-side engineering. My core pursuit centers on backend architecture and web security: understanding vulnerabilities from the first line of code so applications stay quiet, fast, and trustworthy.",
    ],
    factsTitle: "QUICK FACTS",
    facts: [
      { label: "EDUCATION", value: "B.Sc. Informatics Engineering — INSTIKI" },
      { label: "ROLE", value: "Junior Full-Stack Developer" },
      { label: "CORE FOCUS", value: "Backend Architecture & Web Security" },
      { label: "LOCATION", value: "Bali, Indonesia" },
      {
        label: "AVAILABILITY",
        value: "Active Student · Open to Internships & Collaboration",
      },
    ],
    nextLinkLabel: "EXPLORE COLLABORATION PROJECTS ↓",
    pillarsHeader: "THREE CORE PILLARS",
    pillars: [
      {
        num: "01",
        tag: "ARCHITECTURE",
        title: "Backend Architecture",
        desc: "Designing coherent RESTful APIs, normalized relational database schemas, and modular business logic built for clarity and long-term maintainability.",
      },
      {
        num: "02",
        tag: "SECURITY",
        title: "Web Security Mindset",
        desc: "Practicing defense-in-depth from day one—strict input validation, layered authentication & authorization, safe session handling, and OWASP Top 10 mitigation.",
      },
      {
        num: "03",
        tag: "INTEGRATION",
        title: "Full-Stack Integration",
        desc: "Bridging reliable backend services with modern Next.js and TypeScript interfaces so complex operations feel effortless on the surface.",
      },
    ],
  },
} as const;

export default function AboutSection({ lang }: AboutSectionProps) {
  const copy = ABOUT_COPY[lang];

  // Independent scroll-entrance observers for upper profile block, portrait & narrative, and 3-pillar grid
  const [headerRef, isHeaderVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.1,
  });
  const [contentRef, isContentVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.12,
  });
  const [pillarsRef, isPillarsVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.14,
  });

  return (
    <section
      id="about"
      className="satin-glass-surface relative w-full select-none"
    >
      <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        {/* Top Row: Left Editorial Index Column + Right Sculptural Statement */}
        <div
          ref={headerRef}
          className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12"
        >
          {/* Left Metadata Rail */}
          <div className="flex flex-col justify-between lg:col-span-3">
            <div>
              <div
                data-visible={isHeaderVisible}
                style={revealDelay(40)}
                className="reveal-glass inline-flex items-center gap-2.5 font-mono text-[10px] tracking-[0.26em] text-[#111214] uppercase sm:text-[11px]"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#111214]" />
                <span className="font-medium">{copy.sectionNumber}</span>
                <span className="opacity-35">·</span>
                <span>{copy.sectionLabel}</span>
              </div>

              <div
                data-visible={isHeaderVisible}
                style={revealDelay(140)}
                className="reveal-rule-x mt-4 h-px w-24 bg-[#111214]/20"
              />

              <p
                data-visible={isHeaderVisible}
                style={revealDelay(190)}
                className="reveal-glass mt-4 font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase"
              >
                {copy.sidebarTag}
              </p>

              <p
                data-visible={isHeaderVisible}
                style={revealDelay(270)}
                className="reveal-glass mt-3 max-w-[230px] text-[13px] leading-[1.65] text-[#4a4d52]"
              >
                {copy.sidebarNote}
              </p>
            </div>
          </div>

          {/* Right Main Editorial Column */}
          <div className="lg:col-span-9">
            {/* Optical Frosted-to-Focus Line-by-Line Masked Statement */}
            <h2 className="max-w-3xl font-sans text-[clamp(2rem,4.4vw,3.85rem)] leading-[1.09] font-light tracking-[-0.03em] text-[#111214]">
              {copy.statement.map((line, idx) => (
                <span
                  key={idx}
                  className="block overflow-hidden py-1 -my-1"
                >
                  <span
                    data-visible={isHeaderVisible}
                    style={revealDelay(90 + idx * 115)}
                    className="reveal-line-inner block"
                  >
                    {line}
                  </span>
                </span>
              ))}
            </h2>

            {/* Portrait + Narrative & Quick Facts Asymmetric Grid */}
            <div
              ref={contentRef}
              className="mt-12 grid grid-cols-1 items-start gap-10 sm:mt-16 xl:grid-cols-12 xl:gap-12"
            >
              {/* Framed Archival Portrait Card (z-30 isolate + native 2000x1500 unoptimized HD resolution with zero CSS filter blur!) */}
              <div
                data-no-stamp="true"
                className="group relative z-30 isolate xl:col-span-6"
              >
                <div
                  data-visible={isContentVisible}
                  style={revealDelay(80)}
                  className="reveal-curtain border border-[#111214]/[0.18] bg-[#eceeef] p-2.5 shadow-[0_18px_45px_-28px_rgba(17,18,20,0.28)] sm:p-3.5"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#dfe3e7]">
                    <div
                      data-visible={isContentVisible}
                      style={revealDelay(100)}
                      className="reveal-photo-lens relative h-full w-full"
                    >
                      <Image
                        src="/images/putradana-about-hd.jpg"
                        alt={copy.photoAlt}
                        width={2000}
                        height={1500}
                        unoptimized
                        priority
                        draggable={false}
                        className="h-full w-full object-cover object-bottom transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                      />
                    </div>

                    {/* Subtle hairline inner frame */}
                    <div className="pointer-events-none absolute inset-0 ring-1 ring-[#111214]/[0.08] ring-inset" />
                  </div>

                  {/* Archival Frame Caption Bar */}
                  <div
                    data-visible={isContentVisible}
                    style={revealDelay(360)}
                    className="reveal-glass mt-3 flex items-center justify-between gap-4 px-0.5 font-mono text-[9.5px] tracking-[0.22em] text-[#25282c] uppercase"
                  >
                    <span>{copy.photoCaptionLeft}</span>
                    <span className="text-[#4a4d52]">
                      {copy.photoCaptionRight}
                    </span>
                  </div>
                </div>
              </div>

              {/* Personal Story + Hairline Quick-Facts Ledger */}
              <div className="flex flex-col justify-between xl:col-span-6">
                <div className="space-y-4 text-[14.5px] leading-[1.74] text-[#2a2d32] sm:text-[15px]">
                  {copy.storyParagraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      data-visible={isContentVisible}
                      style={revealDelay(170 + idx * 120)}
                      className="reveal-glass"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                {/* Quick-Facts Technical Ledger with Progressive Drafting Rules */}
                <div className="mt-8">
                  <div
                    data-visible={isContentVisible}
                    style={revealDelay(360)}
                    className="reveal-rule-x h-px w-full bg-[#111214]/[0.14]"
                  />

                  <p
                    data-visible={isContentVisible}
                    style={revealDelay(410)}
                    className="reveal-glass py-3 font-mono text-[9.5px] tracking-[0.24em] text-[#4a4d52] uppercase"
                  >
                    {copy.factsTitle}
                  </p>

                  <div
                    data-visible={isContentVisible}
                    style={revealDelay(440)}
                    className="reveal-rule-x h-px w-full bg-[#111214]/[0.14]"
                  />

                  <dl>
                    {copy.facts.map((fact, idx) => (
                      <div key={fact.label}>
                        <div
                          data-visible={isContentVisible}
                          style={revealDelay(470 + idx * 75)}
                          className="reveal-glass grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                        >
                          <dt className="font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase sm:col-span-4">
                            {fact.label}
                          </dt>
                          <dd className="text-[13.5px] font-normal text-[#111214] sm:col-span-8">
                            {fact.value}
                          </dd>
                        </div>

                        <div
                          data-visible={isContentVisible}
                          style={revealDelay(500 + idx * 75)}
                          className="reveal-rule-x h-px w-full bg-[#111214]/[0.12]"
                        />
                      </div>
                    ))}
                  </dl>
                </div>

                <div
                  data-visible={isContentVisible}
                  style={revealDelay(860)}
                  className="reveal-glass mt-6"
                >
                  <a
                    href="#projects"
                    data-hand-target="point"
                    data-no-stamp="true"
                    className="inline-flex items-center font-mono text-[10px] tracking-[0.22em] text-[#111214] uppercase underline underline-offset-4 transition-opacity hover:opacity-65"
                  >
                    {copy.nextLinkLabel}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Hairline-Divided 3-Pillar Grid (01 / 02 / 03 Editorial Columns) */}
      <div ref={pillarsRef} className="relative w-full">
        <div
          data-visible={isPillarsVisible}
          style={revealDelay(0)}
          className="reveal-rule-x h-px w-full bg-[#111214]/[0.13]"
        />

        <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
          <div className="py-3.5">
            <p
              data-visible={isPillarsVisible}
              style={revealDelay(90)}
              className="reveal-glass font-mono text-[9.5px] tracking-[0.24em] text-[#4a4d52] uppercase sm:text-[10px]"
            >
              {copy.pillarsHeader}
            </p>
          </div>

          <div
            data-visible={isPillarsVisible}
            style={revealDelay(130)}
            className="reveal-rule-x h-px w-full bg-[#111214]/[0.11]"
          />

          <div className="grid grid-cols-1 md:grid-cols-3">
            {copy.pillars.map((pillar, idx) => (
              <div
                key={pillar.num}
                className={`relative py-8 sm:py-10 ${
                  idx === 0
                    ? "md:pr-8 lg:pr-10"
                    : idx === 1
                      ? "md:px-8 lg:px-10"
                      : "md:pl-8 lg:pl-10"
                }`}
              >
                {/* Animated vertical drafting divider on desktop & horizontal divider on mobile */}
                {idx > 0 && (
                  <>
                    <div
                      data-visible={isPillarsVisible}
                      style={revealDelay(140 + idx * 110)}
                      className="reveal-rule-x absolute top-0 right-0 left-0 h-px bg-[#111214]/[0.13] md:hidden"
                    />
                    <div
                      data-visible={isPillarsVisible}
                      style={revealDelay(160 + idx * 120)}
                      className="reveal-rule-y pointer-events-none absolute top-0 bottom-0 left-0 hidden w-px bg-[#111214]/[0.13] md:block"
                    />
                  </>
                )}

                <div
                  data-visible={isPillarsVisible}
                  style={revealDelay(180 + idx * 140)}
                  className="reveal-glass"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.24em] text-[#4a4d52] uppercase">
                    <span className="text-[#111214]">{pillar.num}</span>
                    <span>{pillar.tag}</span>
                  </div>

                  <h3 className="mt-5 font-sans text-[20px] font-normal tracking-[-0.02em] text-[#111214] sm:text-[22px]">
                    {pillar.title}
                  </h3>

                  <p className="mt-3 text-[13.5px] leading-[1.68] text-[#2e3136] sm:text-[14px]">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          data-visible={isPillarsVisible}
          style={revealDelay(480)}
          className="reveal-rule-x h-px w-full bg-[#111214]/[0.13]"
        />
      </div>
    </section>
  );
}
