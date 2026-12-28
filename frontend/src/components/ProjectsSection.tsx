"use client";

import React, { useState } from "react";
import type { Lang } from "./Navbar";
import { revealDelay, useSectionReveal } from "./SectionReveal";

interface ProjectsSectionProps {
  lang: Lang;
}

type ProjectScope = "all" | "individual" | "team";

type ProjectKey =
  | "smart-villa"
  | "evaluasi-kinerja"
  | "book-club"
  | "sentiment-offline"
  | "flower-classifier"
  | "coffee-grade";

interface ProjectItem {
  key: ProjectKey;
  num: string;
  scope: "individual" | "team";
  title: string;
  subtitleName?: string;
  repoSlug: string;
  url: string;
  domain: { id: string; en: string };
  scopeBadge: { id: string; en: string };
  tagline: { id: string; en: string };
  summary: { id: string; en: string };
  languages: string[];
  tools: string[];
  tags: string[];
}

const PROJECTS: ProjectItem[] = [
  {
    key: "smart-villa",
    num: "01",
    scope: "team",
    title: "Smart Villa",
    repoSlug: "Central-Saga/capstune1-smartVilla (develop)",
    url: "https://github.com/Central-Saga/capstune1-smartVilla/tree/develop",
    domain: {
      id: "CAPSTONE · WEB, API & ANDROID",
      en: "CAPSTONE · WEB, API & ANDROID",
    },
    scopeBadge: { id: "PROYEK KELOMPOK", en: "TEAM PROJECT" },
    tagline: {
      id: "Platform operasional & penyewaan vila terintegrasi hasil kolaborasi tim.",
      en: "Integrated villa rental and operations platform built collaboratively.",
    },
    summary: {
      id: "Sistem operasional dan reservasi vila berbasis monorepo (Web Frontend, REST API & integrasi Android) yang dilengkapi manajemen hak akses role (RBAC), pencatatan log aktivitas, penyimpanan media S3/MinIO, serta container rootless.",
      en: "Monorepo villa reservation and operations system (Web Frontend, REST API & Android integration) equipped with role-based permissions, audit activity logging, S3/MinIO object storage, and rootless containers.",
    },
    languages: ["PHP 8.3", "TypeScript", "JavaScript", "Kotlin"],
    tools: [
      "Laravel 13",
      "Laravel Sanctum",
      "Next.js 16",
      "React 19",
      "Tailwind CSS 4",
      "PostgreSQL",
      "Redis",
      "MinIO (S3)",
      "Podman Compose",
    ],
    tags: ["CAPSTONE", "MONOREPO", "ROOTLESS PODMAN"],
  },
  {
    key: "evaluasi-kinerja",
    num: "02",
    scope: "individual",
    title: "Evaluasi Kinerja (SEKM)",
    repoSlug: "Central-Saga/Ijuk-Project1-EvaluasiKinerja",
    url: "https://github.com/Central-Saga/Ijuk-Project1-EvaluasiKinerja",
    domain: {
      id: "WEB APP · SISTEM PENDUKUNG KEPUTUSAN",
      en: "WEB APP · DECISION SUPPORT",
    },
    scopeBadge: { id: "INDIVIDU", en: "INDIVIDUAL" },
    tagline: {
      id: "Sistem evaluasi kinerja peserta magang berbasis metode SAW.",
      en: "Intern performance evaluation system powered by the SAW method.",
    },
    summary: {
      id: "Aplikasi web untuk mengelola penilaian dan pemeringkatan kinerja peserta magang menggunakan metode Simple Additive Weighting (SAW) dengan pemisahan hak akses multi-role (Administrator, Mentor, dan Peserta Magang).",
      en: "Web application managing intern evaluations and objective rankings via Simple Additive Weighting (SAW) with multi-role access control for Administrators, Mentors, and Interns.",
    },
    languages: ["PHP 8.3+", "TypeScript", "SQL"],
    tools: [
      "Laravel 13",
      "Laravel Sanctum",
      "Next.js 16",
      "React 19",
      "PostgreSQL",
      "Podman Compose",
      "Docker",
    ],
    tags: ["SAW METHOD", "MULTI-ROLE AUTH", "FULL-STACK"],
  },
  {
    key: "book-club",
    num: "03",
    scope: "individual",
    title: "BookClub",
    repoSlug: "Central-Saga/Ijuk-Project2-BookClub",
    url: "https://github.com/Central-Saga/Ijuk-Project2-BookClub",
    domain: {
      id: "FULL-STACK WEB · KOMUNITAS BACA",
      en: "FULL-STACK WEB · READING COMMUNITY",
    },
    scopeBadge: { id: "INDIVIDU", en: "INDIVIDUAL" },
    tagline: {
      id: "Platform komunitas baca, reading tracker, diskusi klub & pembaca e-book.",
      en: "Community reading platform with tracker, club forums & PDF e-books.",
    },
    summary: {
      id: "Platform web terpisah (REST API & Frontend) untuk mencatat progres halaman bacaan (Reading Tracker), ulasan & rating katalog buku, diskusi klub, Reading Challenge, pembaca dokumen PDF e-book, serta panel admin.",
      en: "Decoupled REST API and web frontend supporting page-level Reading Trackers, book reviews, club discussion threads, Reading Challenges, in-browser PDF e-books, and an admin panel.",
    },
    languages: ["PHP 8.3+", "TypeScript", "SQL"],
    tools: [
      "Laravel 13",
      "Laravel Sanctum",
      "Next.js 16",
      "React 19",
      "Tailwind CSS 4",
      "PostgreSQL",
      "React PDF / FPDF",
      "Docker Compose",
      "GitHub Actions CI",
    ],
    tags: ["REST API", "PDF E-BOOK", "DOCKER CI"],
  },
  {
    key: "sentiment-offline",
    num: "04",
    scope: "individual",
    title: "Sentra — Sentiment Analysis",
    repoSlug: "Central-Saga/Ijuk-Project3-Android-SentimentAnalysisOffline",
    url: "https://github.com/Central-Saga/Ijuk-Project3-Android-SentimentAnalysisOffline",
    domain: {
      id: "ANDROID · ON-DEVICE NLP (OFFLINE)",
      en: "ANDROID · ON-DEVICE NLP (OFFLINE)",
    },
    scopeBadge: { id: "INDIVIDU", en: "INDIVIDUAL" },
    tagline: {
      id: "Aplikasi Android analisis sentimen ulasan Bahasa Indonesia 100% offline.",
      en: "100% offline Indonesian review sentiment analysis on Android.",
    },
    summary: {
      id: "Aplikasi Android yang mengklasifikasikan sentimen ulasan Bahasa Indonesia (positif/negatif, akurasi uji 92,86%) secara lokal tanpa internet menggunakan pipeline preprocessing teks, TF-IDF + Logistic Regression dalam format ONNX, dan Room Database.",
      en: "Android app classifying Indonesian review sentiment (positive/negative, 92.86% test accuracy) completely offline via custom text preprocessing, an ONNX TF-IDF + Logistic Regression model, and Room Database history.",
    },
    languages: ["Kotlin", "Python"],
    tools: [
      "Jetpack Compose",
      "ONNX Runtime Android",
      "Room Database",
      "Coroutines & Flow",
      "Scikit-learn (skl2onnx)",
      "Gradle",
    ],
    tags: ["ONNX MODEL", "92.86% ACC", "OFFLINE-FIRST"],
  },
  {
    key: "flower-classifier",
    num: "05",
    scope: "individual",
    title: "Flower Classifier",
    repoSlug: "Central-Saga/Ijuk-Project4-ML-FlowerClassifier",
    url: "https://github.com/Central-Saga/Ijuk-Project4-ML-FlowerClassifier",
    domain: {
      id: "ANDROID · TFLITE COMPUTER VISION",
      en: "ANDROID · TFLITE COMPUTER VISION",
    },
    scopeBadge: { id: "INDIVIDU", en: "INDIVIDUAL" },
    tagline: {
      id: "Identifikasi citra 4 jenis bunga di Android berbasis MobileNetV2 TFLite.",
      en: "On-device 4-species flower classifier powered by MobileNetV2 TFLite.",
    },
    summary: {
      id: "Aplikasi Android pengenal citra bunga (Bougenville, Kembang Sepatu, Marigold, Mawar) berbasis Transfer Learning MobileNetV2 yang diekspor ke TensorFlow Lite (.tflite), dilengkapi deduplikasi dataset SHA-256 & pHash anti-data-leakage.",
      en: "Android flower image classifier (Bougainvillea, Hibiscus, Marigold, Rose) built with MobileNetV2 Transfer Learning exported to TensorFlow Lite (.tflite), backed by SHA-256 & pHash anti-leakage dataset splitting.",
    },
    languages: ["Kotlin", "Python"],
    tools: [
      "TensorFlow Lite",
      "MobileNetV2",
      "Jupyter Notebook",
      "Android SDK",
      "Perceptual Hash (pHash)",
      "Gradle",
    ],
    tags: ["MOBILENETV2", "TFLITE", "COMPUTER VISION"],
  },
  {
    key: "coffee-grade",
    num: "06",
    scope: "individual",
    title: "CoffeeGrade",
    repoSlug: "Central-Saga/Ijuk-CoffeeGrade",
    url: "https://github.com/Central-Saga/Ijuk-CoffeeGrade",
    domain: {
      id: "ANDROID, WEB ADMIN & ML GRADING",
      en: "ANDROID, WEB ADMIN & ML GRADING",
    },
    scopeBadge: { id: "INDIVIDU", en: "INDIVIDUAL" },
    tagline: {
      id: "Sistem klasifikasi mutu biji kopi terintegrasi Android, Web Admin & AI.",
      en: "End-to-end coffee bean quality grading across Android, Web Admin & AI.",
    },
    summary: {
      id: "Ekosistem monorepo Android (inferensi lokal ResNet50 TFLite Float16 & estimasi harga kopi Bali) yang tersinkronisasi dengan Website Admin Next.js 16 dan REST API Laravel 13 + PostgreSQL + Redis di atas Podman Compose.",
      en: "Full monorepo pairing an offline-first Android app (ResNet50 TFLite Float16 bean grading & Bali price estimation) with a Next.js 16 Admin Web portal and Laravel 13 + PostgreSQL + Redis API on Podman Compose.",
    },
    languages: ["PHP 8.4", "TypeScript", "Kotlin", "Python"],
    tools: [
      "Laravel 13",
      "Next.js 16",
      "Tailwind CSS",
      "Jetpack Compose",
      "TFLite (ResNet50)",
      "OpenCV & ONNX",
      "PostgreSQL 16",
      "Redis 7",
      "Podman Compose",
    ],
    tags: ["RESNET50 TFLITE", "WEB + ANDROID", "PODMAN"],
  },
];

function ProjectSchematic({ projectKey }: { projectKey: ProjectKey }) {
  switch (projectKey) {
    case "smart-villa":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          <path
            d="M180 34 282 86v68l-102 52L78 154V86l102-52Z"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="1"
          />
          <path
            d="M180 56 254 94v50l-74 38-74-38V94l74-38Z"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.3"
          />
          <path
            d="M106 94 180 132l74-38M180 132v50"
            stroke="currentColor"
            strokeOpacity="0.48"
            strokeWidth="1.1"
          />
          <circle cx="180" cy="56" r="4" fill="#18e2c0" />
          <circle cx="254" cy="94" r="3" fill="currentColor" />
          <circle cx="106" cy="94" r="3" fill="currentColor" />
          <circle cx="180" cy="132" r="3.5" fill="#18e2c0" />
          <path
            d="M180 56V26M254 94l28-14M106 94 78 80"
            stroke="#18e2c0"
            strokeOpacity="0.65"
            strokeDasharray="3 3"
          />
          <rect
            x="24"
            y="22"
            width="72"
            height="22"
            stroke="currentColor"
            strokeOpacity="0.28"
          />
          <text
            x="33"
            y="36"
            fill="currentColor"
            fillOpacity="0.75"
            fontSize="8"
            fontFamily="monospace"
            letterSpacing="1.6"
          >
            SYNC: LIVE
          </text>
        </svg>
      );

    case "evaluasi-kinerja":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          <polygon
            points="125,38 182,72 164,140 86,140 68,72"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="1"
          />
          <polygon
            points="125,58 164,81 151,126 99,126 86,81"
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
          <polygon
            points="125,45 174,78 156,133 96,120 76,74"
            fill="#18e2c0"
            fillOpacity="0.12"
            stroke="#18e2c0"
            strokeWidth="1.4"
          />
          <circle cx="125" cy="45" r="3" fill="#18e2c0" />
          <circle cx="174" cy="78" r="3" fill="#18e2c0" />
          <circle cx="156" cy="133" r="3" fill="#18e2c0" />
          {[56, 86, 116, 146].map((y, idx) => (
            <g key={y}>
              <rect
                x="214"
                y={y}
                width="108"
                height="10"
                stroke="currentColor"
                strokeOpacity="0.24"
              />
              <rect
                x="214"
                y={y}
                width={[92, 78, 98, 84][idx]}
                height="10"
                fill="currentColor"
                fillOpacity={idx === 2 ? "0.88" : "0.45"}
              />
            </g>
          ))}
        </svg>
      );

    case "book-club":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          {[66, 98, 130, 162].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y={46 + (idx % 2) * 10}
              width="24"
              height={118 - (idx % 2) * 10}
              stroke="currentColor"
              strokeOpacity={idx === 1 ? "0.9" : "0.38"}
              strokeWidth="1.2"
            />
          ))}
          <rect
            x="208"
            y="54"
            width="24"
            height="112"
            transform="rotate(-11 208 54)"
            stroke="#18e2c0"
            strokeWidth="1.35"
          />
          <line
            x1="46"
            y1="166"
            x2="314"
            y2="166"
            stroke="currentColor"
            strokeOpacity="0.35"
          />
          <circle
            cx="282"
            cy="86"
            r="24"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeDasharray="3 3"
          />
          <circle cx="282" cy="86" r="4" fill="#18e2c0" />
        </svg>
      );

    case "sentiment-offline":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          <rect
            x="132"
            y="24"
            width="96"
            height="162"
            rx="12"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.3"
          />
          <line
            x1="168"
            y1="34"
            x2="192"
            y2="34"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <path
            d="M52 108c24 0 30-34 52-34s28 64 52 64 28-54 50-54 26 42 48 42 28-18 54-18"
            stroke="#18e2c0"
            strokeWidth="1.5"
          />
          <rect
            x="148"
            y="142"
            width="64"
            height="18"
            fill="#18e2c0"
            fillOpacity="0.14"
            stroke="#18e2c0"
            strokeOpacity="0.7"
          />
          <text
            x="156"
            y="154"
            fill="#18e2c0"
            fontSize="7.5"
            fontFamily="monospace"
            letterSpacing="1.4"
          >
            OFFLINE
          </text>
        </svg>
      );

    case "flower-classifier":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          <path
            d="M112 48V34h14M248 48V34h-14M112 162v14h14M248 162v14h-14"
            stroke="#18e2c0"
            strokeWidth="1.4"
          />
          {[0, 45, 90, 135].map((deg) => (
            <ellipse
              key={deg}
              cx="180"
              cy="105"
              rx="46"
              ry="17"
              transform={`rotate(${deg} 180 105)`}
              stroke="currentColor"
              strokeOpacity="0.58"
              strokeWidth="1.15"
            />
          ))}
          <circle
            cx="180"
            cy="105"
            r="9"
            fill="#18e2c0"
            fillOpacity="0.25"
            stroke="#18e2c0"
          />
          <text
            x="252"
            y="46"
            fill="currentColor"
            fillOpacity="0.7"
            fontSize="8"
            fontFamily="monospace"
            letterSpacing="1.5"
          >
            MOBILENETV2
          </text>
        </svg>
      );

    case "coffee-grade":
      return (
        <svg
          viewBox="0 0 360 210"
          fill="none"
          className="h-full w-full text-[#f3f4f5]"
        >
          <circle
            cx="180"
            cy="105"
            r="72"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeDasharray="4 4"
          />
          <circle
            cx="180"
            cy="105"
            r="54"
            stroke="currentColor"
            strokeOpacity="0.34"
          />
          <ellipse
            cx="180"
            cy="105"
            rx="28"
            ry="40"
            transform="rotate(-18 180 105)"
            stroke="#18e2c0"
            strokeWidth="1.5"
          />
          <path
            d="M170 67c-5 15 15 26 10 41s-16 23-10 35"
            stroke="#18e2c0"
            strokeWidth="1.35"
          />
          <text
            x="248"
            y="108"
            fill="#18e2c0"
            fontSize="8"
            fontFamily="monospace"
            letterSpacing="1.6"
          >
            RESNET50
          </text>
        </svg>
      );
  }
}

const PROJECTS_COPY = {
  id: {
    indexTag: "02 · ARSIP KARYA",
    heading: "Proyek & Kolaborasi.",
    partnerBadge: "KOLABORASI · PT CENTRAL SAGA",
    hoverHint: "ARAHKAN KURSOR KE NAMA PROYEK UNTUK MELIHAT RINGKASAN & TECH STACK",
    filters: [
      { key: "all" as ProjectScope, label: "SEMUA", count: "06" },
      { key: "individual" as ProjectScope, label: "INDIVIDU", count: "05" },
      { key: "team" as ProjectScope, label: "KELOMPOK", count: "01" },
    ],
    summaryLabel: "RINGKASAN PROYEK",
    langLabel: "BAHASA",
    toolsLabel: "FRAMEWORK & TOOLS",
    readmeLink: "BACA README GITHUB ↗",
    previewHeader: "PRATINJAU ARSITEKTUR",
    openRepo: "BUKA REPOSITORY GITHUB",
  },
  en: {
    indexTag: "02 · SELECTED WORKS",
    heading: "Projects & Collaboration.",
    partnerBadge: "COLLABORATION · PT CENTRAL SAGA",
    hoverHint: "HOVER OVER ANY PROJECT NAME TO REVEAL SUMMARY & TECH STACK",
    filters: [
      { key: "all" as ProjectScope, label: "ALL", count: "06" },
      { key: "individual" as ProjectScope, label: "INDIVIDUAL", count: "05" },
      { key: "team" as ProjectScope, label: "TEAM", count: "01" },
    ],
    summaryLabel: "PROJECT SUMMARY",
    langLabel: "LANGUAGES",
    toolsLabel: "FRAMEWORKS & TOOLS",
    readmeLink: "READ GITHUB README ↗",
    previewHeader: "ARCHITECTURE PREVIEW",
    openRepo: "OPEN GITHUB REPOSITORY",
  },
} as const;

export default function ProjectsSection({ lang }: ProjectsSectionProps) {
  const copy = PROJECTS_COPY[lang];
  const [scope, setScope] = useState<ProjectScope>("all");
  const [activeKey, setActiveKey] = useState<ProjectKey>("smart-villa");
  const [openDropdownKey, setOpenDropdownKey] = useState<ProjectKey | null>(
    null
  );

  const [topRef, isTopVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.1,
  });
  const [stageRef, isStageVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.08,
  });

  const visibleProjects =
    scope === "all"
      ? PROJECTS
      : PROJECTS.filter((item) => item.scope === scope);

  const activeProject =
    visibleProjects.find((p) => p.key === activeKey) ?? visibleProjects[0];

  const handleSelectScope = (nextScope: ProjectScope) => {
    setScope(nextScope);
    setOpenDropdownKey(null);
    const nextList =
      nextScope === "all"
        ? PROJECTS
        : PROJECTS.filter((p) => p.scope === nextScope);
    if (!nextList.some((p) => p.key === activeKey) && nextList[0]) {
      setActiveKey(nextList[0].key);
    }
  };

  return (
    <section
      id="projects"
      className="satin-glass-surface relative w-full border-b border-[#111214]/[0.13] select-none"
    >
      <div className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        {/* Full-Width Top Bar */}
        <div
          ref={topRef}
          className="flex flex-col justify-between gap-8 pb-10 lg:flex-row lg:items-end lg:pb-14"
        >
          <div>
            <div
              data-visible={isTopVisible}
              style={revealDelay(40)}
              className="reveal-glass flex flex-wrap items-center gap-3"
            >
              <span className="font-mono text-[10px] tracking-[0.26em] text-[#111214] uppercase sm:text-[11px]">
                {copy.indexTag}
              </span>
              <span className="border border-[#111214]/25 bg-[#111214]/[0.04] px-2.5 py-1 font-mono text-[9px] tracking-[0.2em] text-[#111214] uppercase">
                {copy.partnerBadge}
              </span>
            </div>

            <h2 className="mt-4 overflow-hidden py-1 -my-1 font-sans text-[clamp(2.25rem,5vw,4.35rem)] leading-[1.04] font-light tracking-[-0.035em] text-[#111214]">
              <span
                data-visible={isTopVisible}
                style={revealDelay(110)}
                className="reveal-line-inner block"
              >
                {copy.heading}
              </span>
            </h2>

            <p
              data-visible={isTopVisible}
              style={revealDelay(190)}
              className="reveal-glass mt-3 font-mono text-[9.5px] tracking-[0.2em] text-[#4a4d52] uppercase"
            >
              {copy.hoverHint}
            </p>
          </div>

          {/* Scope Segmented Pills: ALL [06] · INDIVIDUAL [05] · TEAM [01] */}
          <div
            data-visible={isTopVisible}
            style={revealDelay(220)}
            className="reveal-glass flex flex-wrap items-center gap-2"
          >
            {copy.filters.map((tab) => {
              const selected = scope === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-hand-target="point"
                  data-no-stamp="true"
                  onClick={() => handleSelectScope(tab.key)}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 border px-4 font-mono text-[10px] tracking-[0.22em] uppercase transition-colors duration-200 ${
                    selected
                      ? "border-[#111214] bg-[#111214] text-[#f3f4f5]"
                      : "border-[#111214]/30 bg-transparent text-[#111214] hover:border-[#111214] hover:bg-[#111214]/[0.05]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={selected ? "text-[#18e2c0]" : "text-[#4a4d52]"}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Asymmetric Interactive Index with Hover Dropdowns (Left) + Dark Obsidian Visual Stage (Right) */}
        <div
          ref={stageRef}
          className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10"
        >
          {/* Left 7 Cols: Interactive Project Index Rows + Smooth Hover Dropdowns */}
          <div className="lg:col-span-7">
            <div
              data-visible={isStageVisible}
              style={revealDelay(0)}
              className="reveal-rule-x h-px w-full bg-[#111214]/[0.18]"
            />

            <div
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") {
                  setOpenDropdownKey(null);
                }
              }}
              className="divide-y divide-[#111214]/[0.13] border-b border-[#111214]/[0.18]"
            >
              {visibleProjects.map((project, idx) => {
                const isDropdownOpen = openDropdownKey === project.key;
                const isActive = activeProject.key === project.key;
                const isTeam = project.scope === "team";

                return (
                  <div
                    key={project.key}
                    data-visible={isStageVisible}
                    style={revealDelay(60 + idx * 65)}
                    data-hand-target="point"
                    data-no-stamp="true"
                    onPointerEnter={(e) => {
                      setActiveKey(project.key);
                      if (e.pointerType === "mouse") {
                        setOpenDropdownKey(project.key);
                      }
                    }}
                    onClick={() => {
                      setActiveKey(project.key);
                      setOpenDropdownKey((prev) =>
                        prev === project.key ? null : project.key
                      );
                    }}
                    className={`reveal-glass group relative cursor-pointer transition-colors duration-200 ${
                      isDropdownOpen
                        ? "bg-[#111214]/[0.05]"
                        : isActive
                          ? "bg-[#111214]/[0.025]"
                          : "hover:bg-[#111214]/[0.03]"
                    }`}
                  >
                    {/* Active left accent bar */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-0 left-0 w-[3px] bg-[#111214] origin-top transition-transform duration-300 ${
                        isDropdownOpen || isActive ? "scale-y-100" : "scale-y-0"
                      }`}
                    />

                    {/* Main Compact Project Row */}
                    <div className="flex items-center justify-between gap-4 px-3 py-5 sm:px-5 sm:py-6">
                      <div className="flex min-w-0 items-baseline gap-4 sm:gap-6">
                        <span
                          className={`font-mono text-[11px] tracking-[0.22em] transition-opacity ${
                            isDropdownOpen || isActive
                              ? "font-semibold text-[#111214]"
                              : "text-[#4a4d52]"
                          }`}
                        >
                          {project.num}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3
                              className={`font-sans text-[20px] tracking-[-0.025em] text-[#111214] transition-transform duration-200 sm:text-[25px] ${
                                isDropdownOpen
                                  ? "translate-x-1 font-normal"
                                  : "font-light group-hover:translate-x-1"
                              }`}
                            >
                              {project.title}
                            </h3>

                            <span
                              className={`px-2 py-0.5 font-mono text-[8.5px] tracking-[0.2em] uppercase ${
                                isTeam
                                  ? "bg-[#111214] text-[#f3f4f5]"
                                  : "border border-[#111214]/25 text-[#2e3136]"
                              }`}
                            >
                              {project.scopeBadge[lang]}
                            </span>

                            {/* Animated dropdown chevron indicator */}
                            <span
                              aria-hidden="true"
                              className={`inline-block font-mono text-[11px] text-[#4a4d52] transition-transform duration-300 ${
                                isDropdownOpen ? "rotate-180 text-[#111214]" : ""
                              }`}
                            >
                              ▾
                            </span>
                          </div>

                          <p className="mt-1 font-mono text-[9.5px] tracking-[0.2em] text-[#4a4d52] uppercase">
                            {project.domain[lang]}
                          </p>
                        </div>
                      </div>

                      {/* Direct 1-click GitHub button */}
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-hand-target="point"
                        data-no-stamp="true"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`GitHub ${project.title}`}
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center border font-mono text-[13px] transition-all duration-200 ${
                          isDropdownOpen
                            ? "border-[#111214] bg-[#111214] text-[#f3f4f5]"
                            : "border-[#111214]/25 text-[#111214] hover:border-[#111214] hover:bg-[#111214] hover:text-[#f3f4f5]"
                        }`}
                      >
                        ↗
                      </a>
                    </div>

                    {/* Smooth CSS-Grid Accordion Hover Dropdown (README Summary + Verified Languages & Tools) */}
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isDropdownOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="mx-3 mb-5 border-t border-[#111214]/[0.12] pt-4 pl-7 sm:mx-5 sm:mb-6 sm:pl-11">
                          {/* Concise README Summary */}
                          <p className="font-mono text-[9px] tracking-[0.22em] text-[#4a4d52] uppercase">
                            {copy.summaryLabel}
                          </p>
                          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-[1.68] text-[#1f2125] sm:text-[14px]">
                            {project.summary[lang]}
                          </p>

                          {/* Languages + Frameworks/Tools Structured Pills */}
                          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                            <div className="sm:col-span-4">
                              <p className="font-mono text-[8.5px] tracking-[0.22em] text-[#4a4d52] uppercase">
                                {copy.langLabel}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {project.languages.map((l) => (
                                  <span
                                    key={l}
                                    className="bg-[#111214] px-2 py-0.5 font-mono text-[9px] tracking-[0.14em] text-[#f3f4f5]"
                                  >
                                    {l}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="sm:col-span-8">
                              <p className="font-mono text-[8.5px] tracking-[0.22em] text-[#4a4d52] uppercase">
                                {copy.toolsLabel}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {project.tools.map((tool) => (
                                  <span
                                    key={tool}
                                    className="border border-[#111214]/25 bg-[#f4f5f6]/80 px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] text-[#111214]"
                                  >
                                    {tool}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Direct README Link inside Dropdown */}
                          <div className="mt-4">
                            <a
                              href={project.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-hand-target="point"
                              data-no-stamp="true"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center font-mono text-[9.5px] font-medium tracking-[0.2em] text-[#111214] uppercase underline underline-offset-4 transition-opacity hover:opacity-65"
                            >
                              {copy.readmeLink}
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: High-Contrast Dark Obsidian Visual Stage (z-30 isolate) */}
          <div
            data-no-stamp="true"
            className="relative z-30 isolate lg:sticky lg:top-10 lg:col-span-5"
          >
            <div
              data-visible={isStageVisible}
              style={revealDelay(160)}
              className="reveal-curtain border border-[#111214] bg-[#121417] p-5 text-[#f3f4f5] shadow-[0_24px_60px_-28px_rgba(17,18,20,0.5)] sm:p-7"
            >
              {/* Stage Top Meta Bar */}
              <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-4 font-mono text-[9.5px] tracking-[0.22em] uppercase">
                <span className="text-white/60">{copy.previewHeader}</span>
                <span className="inline-flex items-center gap-2 text-[#18e2c0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#18e2c0]" />
                  PT CENTRAL SAGA
                </span>
              </div>

              {/* Custom Geometric Wireframe Blueprint Canvas */}
              <div className="relative mt-5 aspect-[16/10] w-full overflow-hidden border border-white/10 bg-[#0c0e10]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-[0.12]"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
                    backgroundSize: "24px 24px",
                  }}
                />

                <div
                  key={activeProject.key}
                  className="relative flex h-full w-full items-center justify-center p-4 animate-[fadeIn_0.35s_ease-out]"
                >
                  <ProjectSchematic projectKey={activeProject.key} />
                </div>

                <span className="pointer-events-none absolute bottom-2.5 left-3.5 font-mono text-[10px] tracking-[0.24em] text-white/40">
                  #{activeProject.num}
                </span>
              </div>

              {/* Stage Title + Single Punchy 1-Line Summary + Tags */}
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-sans text-[23px] font-light tracking-[-0.025em] text-white sm:text-[26px]">
                    {activeProject.title}
                  </h3>
                  <span className="border border-white/20 px-2.5 py-0.5 font-mono text-[9px] tracking-[0.2em] text-white/80 uppercase">
                    {activeProject.scopeBadge[lang]}
                  </span>
                </div>

                <p className="mt-2 text-[13.5px] leading-[1.6] text-white/75 sm:text-[14px]">
                  {activeProject.tagline[lang]}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {activeProject.tags.map((tag) => (
                    <span
                      key={tag}
                      className="bg-white/[0.07] px-2.5 py-1 font-mono text-[8.5px] tracking-[0.2em] text-white/70 uppercase"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-6 border-t border-white/12 pt-5">
                  <p className="truncate font-mono text-[9.5px] tracking-[0.14em] text-white/45">
                    github.com/{activeProject.repoSlug}
                  </p>

                  <a
                    href={activeProject.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-hand-target="point"
                    data-no-stamp="true"
                    className="mt-3.5 inline-flex h-11 w-full items-center justify-between border border-[#f3f4f5] bg-[#f3f4f5] px-5 font-mono text-[10px] font-medium tracking-[0.22em] text-[#111214] uppercase transition-colors duration-200 hover:border-[#18e2c0] hover:bg-[#18e2c0] hover:text-[#061c18]"
                  >
                    <span>{copy.openRepo}</span>
                    <span className="text-[13px]">↗</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
