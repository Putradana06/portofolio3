"use client";

import React, { useState } from "react";
import type { Lang } from "./Navbar";
import { revealDelay, useSectionReveal } from "./SectionReveal";

interface SkillsSectionProps {
  lang: Lang;
}

type SkillCategory = "all" | "backend" | "infra" | "frontend";

type TechId =
  | "laravel"
  | "php"
  | "python"
  | "postgresql"
  | "docker"
  | "podman"
  | "nextjs"
  | "react"
  | "javascript"
  | "tailwind";

interface TechItem {
  id: TechId;
  code: string;
  name: string;
  category: Exclude<SkillCategory, "all">;
  badge: { id: string; en: string };
  role: { id: string; en: string };
  desc: { id: string; en: string };
}

const TECH_ITEMS: TechItem[] = [
  {
    id: "laravel",
    code: "01",
    name: "Laravel",
    category: "backend",
    badge: { id: "BACKEND FRAMEWORK", en: "BACKEND FRAMEWORK" },
    role: {
      id: "REST API, Middleware & Auth",
      en: "REST API, Middleware & Auth",
    },
    desc: {
      id: "Membangun arsitektur backend modular dengan Eloquent ORM, proteksi CSRF/XSS bawaan, middleware otorisasi berlapis, dan struktur API yang rapi.",
      en: "Architecting modular backend services with Eloquent ORM, built-in CSRF/XSS guards, layered authorization middleware, and clean API routing.",
    },
  },
  {
    id: "php",
    code: "02",
    name: "PHP",
    category: "backend",
    badge: { id: "SERVER LANGUAGE", en: "SERVER LANGUAGE" },
    role: {
      id: "Pemrosesan Server & OOP",
      en: "Server-Side Logic & OOP",
    },
    desc: {
      id: "Menulis logika sisi server berbasis Object-Oriented Programming yang ketat tipe data, pengelolaan sesi aman, serta validasi request di sisi backend.",
      en: "Writing strict object-oriented server logic, secure session lifecycle handling, and thorough server-side request validation.",
    },
  },
  {
    id: "python",
    code: "03",
    name: "Python",
    category: "backend",
    badge: { id: "BACKEND & SECURITY", en: "BACKEND & SECURITY" },
    role: {
      id: "Otomasi, Scripting & Security Lab",
      en: "Automation, Scripting & Security Lab",
    },
    desc: {
      id: "Digunakan untuk layanan backend ringan, skrip otomasi pengolahan data, serta eksplorasi pengujian keamanan dan analisis kerentanan aplikasi web.",
      en: "Used for lightweight backend services, automation scripting, and hands-on web security testing and vulnerability analysis.",
    },
  },
  {
    id: "postgresql",
    code: "04",
    name: "PostgreSQL",
    category: "infra",
    badge: { id: "RELATIONAL DB", en: "RELATIONAL DB" },
    role: {
      id: "Skema Relasional & Integritas Data",
      en: "Relational Schema & Data Integrity",
    },
    desc: {
      id: "Merancang struktur tabel ternormalisasi, transaksi ACID, optimasi indeks kueri, serta penggunaan parameterized query untuk mencegah SQL Injection.",
      en: "Designing normalized schemas, ACID-compliant transactions, indexed queries, and parameterized statements hardened against SQL injection.",
    },
  },
  {
    id: "docker",
    code: "05",
    name: "Docker",
    category: "infra",
    badge: { id: "CONTAINERIZATION", en: "CONTAINERIZATION" },
    role: {
      id: "Lingkungan Layanan Terisolasi",
      en: "Reproducible Service Containers",
    },
    desc: {
      id: "Membungkus aplikasi web, database, dan dependensi ke dalam container terstandarisasi agar berjalan konsisten dari tahap pengembangan hingga produksi.",
      en: "Packaging web applications, databases, and runtime dependencies into isolated containers for consistent dev-to-production parity.",
    },
  },
  {
    id: "podman",
    code: "06",
    name: "Podman",
    category: "infra",
    badge: { id: "ROOTLESS CONTAINER", en: "ROOTLESS CONTAINER" },
    role: {
      id: "Isolasi Container Tanpa Root Daemon",
      en: "Daemonless & Rootless Isolation",
    },
    desc: {
      id: "Menjalankan container secara daemonless dan rootless (prinsip least-privilege) untuk memperkecil permukaan serangan pada infrastruktur server.",
      en: "Running containers daemonlessly and rootlessly under least-privilege principles to minimize the server infrastructure attack surface.",
    },
  },
  {
    id: "nextjs",
    code: "07",
    name: "Next.js",
    category: "frontend",
    badge: { id: "FULL-STACK REACT", en: "FULL-STACK REACT" },
    role: {
      id: "App Router, SSR & Integrasi API",
      en: "App Router, SSR & API Integration",
    },
    desc: {
      id: "Membangun antarmuka web modern dengan Server Components, routing cepat, optimasi performa, serta jembatan komunikasi yang aman ke layanan backend.",
      en: "Building modern web frontends with Server Components, fast routing, performance optimization, and clean backend API integration.",
    },
  },
  {
    id: "react",
    code: "08",
    name: "React",
    category: "frontend",
    badge: { id: "UI ARCHITECTURE", en: "UI ARCHITECTURE" },
    role: {
      id: "Komponen Modular & State",
      en: "Component Architecture & State",
    },
    desc: {
      id: "Menyusun antarmuka interaktif berbasis komponen yang dapat dipakai ulang dengan alur data terprediksi dan pengalaman pengguna yang responsif.",
      en: "Crafting interactive, reusable component hierarchies with predictable state flow and responsive user feedback.",
    },
  },
  {
    id: "javascript",
    code: "09",
    name: "JavaScript",
    category: "frontend",
    badge: { id: "CORE WEB (ES6+)", en: "CORE WEB (ES6+)" },
    role: {
      id: "Logika Asinkron & Interaktivitas",
      en: "Async Logic & Web Interactivity",
    },
    desc: {
      id: "Mengelola komunikasi klien-server asinkron (Fetch/REST), validasi sisi klien, serta interaksi antarmuka dinamis di peramban modern.",
      en: "Powering asynchronous client-server communication, client-side validation, and dynamic browser interactivity.",
    },
  },
  {
    id: "tailwind",
    code: "10",
    name: "Tailwind CSS",
    category: "frontend",
    badge: { id: "DESIGN SYSTEM", en: "DESIGN SYSTEM" },
    role: {
      id: "Tata Letak Responsif & Presisi",
      en: "Responsive Editorial Styling",
    },
    desc: {
      id: "Menerjemahkan sistem desain minimalis ke antarmuka yang konsisten, bersih, ringan, dan adaptif di berbagai ukuran layar.",
      en: "Translating minimalist design systems into clean, lightweight, and responsive layouts across all viewport sizes.",
    },
  },
];

function TechGlyph({ id }: { id: TechId }) {
  const common =
    "h-5 w-5 stroke-[#111214] text-[#111214] transition-transform duration-300 group-hover:scale-110";

  switch (id) {
    case "laravel":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <path d="M4.5 7.2 9 4.6l4.5 2.6v5.2L9 15l-4.5-2.6V7.2Z" />
          <path d="m13.5 12.4 3-1.7 3 1.7v3.6l-6 3.4-4.5-2.6v-1.8" />
          <path d="M9 9.8v5.2M4.5 7.2 9 9.8l4.5-2.6" />
        </svg>
      );
    case "php":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <ellipse cx="12" cy="12" rx="9.5" ry="5.8" />
          <path d="M7.2 14.2 8 9.8h2a1.3 1.3 0 0 1 0 2.6H7.6M11.6 14.2l.9-4.4M12.1 12h2.1M14.6 9.8l-.9 4.4M15.8 14.2l.8-4.4h1.9a1.3 1.3 0 0 1 0 2.6h-2.3" />
        </svg>
      );
    case "python":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <path d="M12 3.5c-3.2 0-3.8 1.3-3.8 2.9v2.1h3.9v.9H6.6C4.7 9.4 3.5 10.7 3.5 13c0 2.2 1.2 3.5 3.1 3.5h1.6v-2.2c0-1.6 1.3-2.8 2.9-2.8h4.5c1.3 0 2.2-.9 2.2-2.2V6.4c0-1.6-1.4-2.9-5.8-2.9Z" />
          <path d="M12 20.5c3.2 0 3.8-1.3 3.8-2.9v-2.1h-3.9v-.9h5.5c1.9 0 3.1-1.3 3.1-3.6 0-2.2-1.2-3.5-3.1-3.5h-1.6v2.2c0 1.6-1.3 2.8-2.9 2.8H8.4c-1.3 0-2.2.9-2.2 2.2v2.9c0 1.6 1.4 2.9 5.8 2.9Z" />
          <circle cx="10" cy="6.2" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="14" cy="17.8" r="0.65" fill="currentColor" stroke="none" />
        </svg>
      );
    case "postgresql":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <ellipse cx="12" cy="6.2" rx="7" ry="2.7" />
          <path d="M5 6.2v5.6c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7V6.2" />
          <path d="M5 11.8v5.8c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7v-5.8" />
        </svg>
      );
    case "docker":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <rect x="4.5" y="10" width="2.6" height="2.4" />
          <rect x="7.6" y="10" width="2.6" height="2.4" />
          <rect x="10.7" y="10" width="2.6" height="2.4" />
          <rect x="7.6" y="7.1" width="2.6" height="2.4" />
          <rect x="10.7" y="7.1" width="2.6" height="2.4" />
          <rect x="13.8" y="10" width="2.6" height="2.4" />
          <path d="M3.2 13.2h14.4c1.2 0 2.3-.5 3.2-1.6-.4 1.8-1.4 2.7-2.5 3-1 3.1-4.1 4.9-8.3 4.9-4.1 0-6.7-2-6.8-6.3Z" />
        </svg>
      );
    case "podman":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <path d="M12 3.4 19.2 7.5v8.2L12 19.8 4.8 15.7V7.5L12 3.4Z" />
          <path d="M12 7.4a4.2 4.2 0 0 1 4.2 4.2v3.1H7.8v-3.1A4.2 4.2 0 0 1 12 7.4Z" />
          <circle cx="10.5" cy="11.4" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="13.5" cy="11.4" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case "nextjs":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <circle cx="12" cy="12" r="8.6" />
          <path d="M8.8 15.8V8.4l8.1 10.2M15.2 8.4v4.8" />
        </svg>
      );
    case "react":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.25" className={common}>
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <ellipse cx="12" cy="12" rx="9" ry="3.5" />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.5"
            transform="rotate(60 12 12)"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.5"
            transform="rotate(120 12 12)"
          />
        </svg>
      );
    case "javascript":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <rect x="3.8" y="3.8" width="16.4" height="16.4" rx="1.8" />
          <path d="M10.4 10.5v5.1a1.7 1.7 0 0 1-3.2.6M16.9 11.2c-.4-.6-1.1-.9-1.9-.9-1 0-1.7.5-1.7 1.3 0 1.8 3.7 1 3.7 3 0 .9-.8 1.6-2 1.6-.9 0-1.7-.4-2.1-1.1" />
        </svg>
      );
    case "tailwind":
      return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.35" className={common}>
          <path d="M6.2 10.4c1-2.6 2.7-3.9 5.3-3.9 3.6 0 4.3 2.6 6.2 3.1 1.3.3 2.4-.1 3.3-1.3-1 2.6-2.7 3.9-5.3 3.9-3.6 0-4.3-2.6-6.2-3.1-1.3-.3-2.4.1-3.3 1.3Z" />
          <path d="M3 15.7c1-2.6 2.7-3.9 5.3-3.9 3.6 0 4.3 2.6 6.2 3.1 1.3.3 2.4-.1 3.3-1.3-1 2.6-2.7 3.9-5.3 3.9-3.6 0-4.3-2.6-6.2-3.1-1.3-.3-2.4.1-3.3 1.3Z" />
        </svg>
      );
  }
}

const SKILLS_COPY = {
  id: {
    sectionNumber: "02",
    sectionLabel: "KEAHLIAN & TEKNOLOGI",
    sidebarTag: "ARSITEKTUR & EKOSISTEM",
    sidebarNote:
      "Kombinasi bahasa backend, database relasional, isolasi container, dan antarmuka modern yang saya gunakan.",
    statement: [
      "Perangkat yang tepat",
      "untuk membangun sistem",
      "yang aman & terisolasi.",
    ],
    filters: [
      { key: "all" as SkillCategory, label: "SEMUA STACK", count: 10 },
      { key: "backend" as SkillCategory, label: "BACKEND & LOGIC", count: 3 },
      {
        key: "infra" as SkillCategory,
        label: "DATABASE & CONTAINER",
        count: 3,
      },
      { key: "frontend" as SkillCategory, label: "FRONTEND WEB", count: 4 },
    ],
    workflowHeader: "STANDAR KEAMANAN & ALUR PENGEMBANGAN",
    workflows: [
      {
        code: "S-01",
        tag: "INPUT & AUTH",
        title: "Validasi & Kontrol Akses",
        desc: "Menerapkan validasi input ketat, sanitasi request, manajemen sesi/token aman, serta pembatasan hak akses di level middleware Laravel & API.",
      },
      {
        code: "S-02",
        tag: "DATA LAYER",
        title: "Integritas PostgreSQL",
        desc: "Menjaga konsistensi transaksi data relasional dengan skema terstruktur, pembatasan hak user database, dan kueri terparameterisasi.",
      },
      {
        code: "S-03",
        tag: "ISOLATION",
        title: "Container Docker & Podman",
        desc: "Mengisolasi layanan aplikasi dan database di dalam container—termasuk eksekusi rootless dengan Podman untuk menekan risiko eskalasi hak akses.",
      },
      {
        code: "S-04",
        tag: "HARDENING",
        title: "Mitigasi Celah Web",
        desc: "Mengevaluasi potensi kerentanan umum (OWASP Top 10), pemisahan variabel rahasia (.env), serta pengujian endpoint menggunakan skrip Python.",
      },
    ],
    nextCta: "LIHAT IMPLEMENTASI PADA PROYEK ↓",
  },
  en: {
    sectionNumber: "02",
    sectionLabel: "SKILLS & TECH STACK",
    sidebarTag: "ARCHITECTURE & ECOSYSTEM",
    sidebarNote:
      "A focused toolkit spanning server-side frameworks, relational storage, rootless containers, and modern web UI.",
    statement: [
      "Purpose-picked tools",
      "for secure, isolated",
      "web architecture.",
    ],
    filters: [
      { key: "all" as SkillCategory, label: "ALL STACK", count: 10 },
      { key: "backend" as SkillCategory, label: "BACKEND & LOGIC", count: 3 },
      {
        key: "infra" as SkillCategory,
        label: "DATABASE & CONTAINERS",
        count: 3,
      },
      { key: "frontend" as SkillCategory, label: "FRONTEND WEB", count: 4 },
    ],
    workflowHeader: "SECURITY STANDARDS & ENGINEERING WORKFLOW",
    workflows: [
      {
        code: "S-01",
        tag: "INPUT & AUTH",
        title: "Validation & Access Control",
        desc: "Enforcing strict request validation, payload sanitization, safe session/token handling, and role-based middleware guards across Laravel & APIs.",
      },
      {
        code: "S-02",
        tag: "DATA LAYER",
        title: "PostgreSQL Data Integrity",
        desc: "Maintaining relational consistency with normalized schemas, scoped database credentials, and parameterized queries against injection.",
      },
      {
        code: "S-03",
        tag: "ISOLATION",
        title: "Docker & Podman Containers",
        desc: "Isolating application runtimes and databases in reproducible containers—leveraging Podman's daemonless, rootless model to limit privilege risks.",
      },
      {
        code: "S-04",
        tag: "HARDENING",
        title: "Web Vulnerability Defense",
        desc: "Checking against common OWASP Top 10 pitfalls, isolating environment secrets, and probing API behavior with custom Python scripts.",
      },
    ],
    nextCta: "SEE IMPLEMENTATION IN PROJECTS ↓",
  },
} as const;

export default function SkillsSection({ lang }: SkillsSectionProps) {
  const copy = SKILLS_COPY[lang];
  const [activeCategory, setActiveCategory] = useState<SkillCategory>("all");

  const [headerRef, isHeaderVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.1,
  });
  const [matrixRef, isMatrixVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.08,
  });
  const [workflowRef, isWorkflowVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.12,
  });

  const filteredItems =
    activeCategory === "all"
      ? TECH_ITEMS
      : TECH_ITEMS.filter((item) => item.category === activeCategory);

  return (
    <section
      id="skills"
      className="satin-glass-surface relative w-full select-none"
    >
      <div className="mx-auto max-w-[1440px] px-6 pt-20 pb-16 sm:px-10 sm:pt-28 sm:pb-20 lg:px-14 lg:pt-32 lg:pb-24">
        {/* Zone 1: Editorial Index Rail + Sculptural Statement + Interactive Category Filter */}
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
                className="reveal-glass mt-3 max-w-[235px] text-[13px] leading-[1.65] text-[#4a4d52]"
              >
                {copy.sidebarNote}
              </p>
            </div>
          </div>

          {/* Right Main Editorial Column */}
          <div className="lg:col-span-9">
            <h2 className="max-w-3xl font-sans text-[clamp(2rem,4.4vw,3.85rem)] leading-[1.09] font-light tracking-[-0.03em] text-[#111214]">
              {copy.statement.map((line, idx) => (
                <span key={idx} className="block overflow-hidden py-1 -my-1">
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

            {/* Interactive Category Filter Tabs */}
            <div
              data-visible={isHeaderVisible}
              style={revealDelay(420)}
              className="reveal-glass mt-10 flex flex-wrap items-center gap-2 sm:mt-12"
            >
              {copy.filters.map((tab) => {
                const isActive = activeCategory === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    data-hand-target="point"
                    data-no-stamp="true"
                    onClick={() => setActiveCategory(tab.key)}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2.5 border px-4 font-mono text-[10px] tracking-[0.21em] uppercase transition-colors duration-200 ${
                      isActive
                        ? "border-[#111214] bg-[#111214] text-[#f3f4f5]"
                        : "border-[#111214]/30 bg-transparent text-[#1c1e22] hover:border-[#111214] hover:bg-[#111214]/[0.05]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[9px] ${
                        isActive ? "text-[#f3f4f5]/70" : "text-[#4a4d52]"
                      }`}
                    >
                      [{String(tab.count).padStart(2, "0")}]
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zone 2: Hairline Architectural Tech Stack Matrix (10 Technologies) */}
        <div ref={matrixRef} className="mt-12 sm:mt-16">
          <div
            data-visible={isMatrixVisible}
            style={revealDelay(0)}
            className="reveal-rule-x h-px w-full bg-[#111214]/[0.15]"
          />

          <div className="grid grid-cols-1 border-l border-[#111214]/[0.13] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {filteredItems.map((item, idx) => (
              <article
                key={item.id}
                data-visible={isMatrixVisible}
                style={revealDelay(60 + idx * 55)}
                className="reveal-glass group relative flex flex-col justify-between border-r border-b border-[#111214]/[0.13] p-6 transition-colors duration-300 hover:bg-[#111214]/[0.03] sm:p-7"
              >
                <div>
                  {/* Card Top Bar: Index Number + Domain Badge */}
                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase">
                    <span className="text-[#111214]">{item.code}</span>
                    <span className="truncate text-right">
                      {item.badge[lang]}
                    </span>
                  </div>

                  {/* Monochrome Geometric Tech Mark + Title */}
                  <div className="mt-6 flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#111214]/[0.16] bg-[#f4f5f6]/70">
                      <TechGlyph id={item.id} />
                    </div>
                    <div>
                      <h3 className="font-sans text-[19px] leading-tight font-normal tracking-[-0.02em] text-[#111214]">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 font-mono text-[9.5px] tracking-[0.14em] text-[#4a4d52]">
                        {item.role[lang]}
                      </p>
                    </div>
                  </div>

                  {/* Technical Usage Description */}
                  <p className="mt-5 text-[13px] leading-[1.66] text-[#2e3136]">
                    {item.desc[lang]}
                  </p>
                </div>

                {/* Subtle bottom progress/accent line on hover */}
                <div className="mt-6 h-px w-full bg-[#111214]/[0.09]">
                  <div className="h-full w-6 bg-[#111214]/60 transition-all duration-300 group-hover:w-full" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* Zone 3: 4-Stage Security & Deployment Workflow Strip (S-01 .. S-04) */}
      <div ref={workflowRef} className="relative w-full">
        <div
          data-visible={isWorkflowVisible}
          style={revealDelay(0)}
          className="reveal-rule-x h-px w-full bg-[#111214]/[0.13]"
        />

        <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
            <p
              data-visible={isWorkflowVisible}
              style={revealDelay(80)}
              className="reveal-glass font-mono text-[9.5px] tracking-[0.24em] text-[#4a4d52] uppercase sm:text-[10px]"
            >
              {copy.workflowHeader}
            </p>

            <a
              href="#projects"
              data-hand-target="point"
              data-no-stamp="true"
              data-visible={isWorkflowVisible}
              style={revealDelay(140)}
              className="reveal-glass font-mono text-[9.5px] tracking-[0.22em] text-[#111214] uppercase underline underline-offset-4 transition-opacity hover:opacity-65 sm:text-[10px]"
            >
              {copy.nextCta}
            </a>
          </div>

          <div
            data-visible={isWorkflowVisible}
            style={revealDelay(130)}
            className="reveal-rule-x h-px w-full bg-[#111214]/[0.11]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {copy.workflows.map((step, idx) => (
              <div
                key={step.code}
                className={`relative py-8 sm:py-10 ${
                  idx === 0
                    ? "sm:pr-7 lg:pr-8"
                    : idx === 1
                      ? "sm:pl-7 lg:px-8"
                      : idx === 2
                        ? "sm:pr-7 lg:px-8"
                        : "sm:pl-7 lg:pl-8"
                }`}
              >
                {/* Responsive drafting dividers */}
                {idx > 0 && (
                  <div
                    data-visible={isWorkflowVisible}
                    style={revealDelay(140 + idx * 90)}
                    className="reveal-rule-x absolute top-0 right-0 left-0 h-px bg-[#111214]/[0.13] sm:hidden"
                  />
                )}
                {idx >= 2 && (
                  <div
                    data-visible={isWorkflowVisible}
                    style={revealDelay(180 + idx * 90)}
                    className="reveal-rule-x absolute top-0 right-0 left-0 hidden h-px bg-[#111214]/[0.13] sm:block lg:hidden"
                  />
                )}
                {idx % 2 === 1 && (
                  <div
                    data-visible={isWorkflowVisible}
                    style={revealDelay(160 + idx * 100)}
                    className="reveal-rule-y pointer-events-none absolute top-0 bottom-0 left-0 hidden w-px bg-[#111214]/[0.13] sm:block lg:hidden"
                  />
                )}
                {idx > 0 && (
                  <div
                    data-visible={isWorkflowVisible}
                    style={revealDelay(160 + idx * 100)}
                    className="reveal-rule-y pointer-events-none absolute top-0 bottom-0 left-0 hidden w-px bg-[#111214]/[0.13] lg:block"
                  />
                )}

                <div
                  data-visible={isWorkflowVisible}
                  style={revealDelay(170 + idx * 120)}
                  className="reveal-glass"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.24em] text-[#4a4d52] uppercase">
                    <span className="text-[#111214]">{step.code}</span>
                    <span>{step.tag}</span>
                  </div>

                  <h3 className="mt-4 font-sans text-[18.5px] font-normal tracking-[-0.02em] text-[#111214] sm:text-[20px]">
                    {step.title}
                  </h3>

                  <p className="mt-2.5 text-[13.5px] leading-[1.66] text-[#2e3136]">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          data-visible={isWorkflowVisible}
          style={revealDelay(520)}
          className="reveal-rule-x h-px w-full bg-[#111214]/[0.13]"
        />
      </div>
    </section>
  );
}
