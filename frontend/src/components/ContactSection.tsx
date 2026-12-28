"use client";

import React, { useState } from "react";
import type { Lang } from "./Navbar";
import { revealDelay, useSectionReveal } from "./SectionReveal";

interface ContactSectionProps {
  lang: Lang;
}

const TARGET_EMAIL = "wayanijuk6166@gmail.com";
const INSTAGRAM_URL = "https://www.instagram.com/ptraaaa.__/";
const GITHUB_URL = "https://github.com/Putradana06";

const CONTACT_COPY = {
  id: {
    indexTag: "03 · KONTAK & KOLABORASI",
    headline: ["Mari bangun sistem", "yang andal bersama."],
    subnote:
      "Terbuka untuk peluang magang, kolaborasi proyek web, maupun diskusi seputar arsitektur backend dan keamanan aplikasi.",
    channelsHeader: "SALURAN LANGSUNG",
    copyBtn: "SALIN",
    copiedBtn: "TERSALIN ✓",
    formHeader: "KIRIM PESAN KE GMAIL",
    formTarget: `TUJUAN · ${TARGET_EMAIL}`,
    nameLabel: "01 · NAMA LENGKAP",
    namePlaceholder: "Nama Anda",
    emailLabel: "02 · EMAIL PENGIRIM",
    emailPlaceholder: "nama@email.com",
    subjectLabel: "03 · SUBJEK",
    subjectPlaceholder: "Tawaran Magang / Kolaborasi Proyek",
    messageLabel: "04 · PESAN",
    messagePlaceholder: "Tuliskan detail pesan atau rencana proyek Anda...",
    submitIdle: "KIRIM PESAN KE GMAIL",
    submitSending: "MENGIRIM PESAN...",
    successTitle: "Pesan berhasil dikirim ke Gmail Putradana!",
    successActivationHint:
      "Catatan pengiriman pertama: cek kotak masuk / folder Spam wayanijuk6166@gmail.com dan klik 'Activate Form' satu kali agar semua pesan berikutnya langsung masuk otomatis.",
    successSmtpDetail:
      "Pesan telah diterima di wayanijuk6166@gmail.com dan akan segera dibalas.",
    fallbackGmailLink: "Atau buka langsung via Gmail Compose ↗",
    footerRole: "MAHASISWA TEKNIK INFORMATIKA — INSTIKI · BALI",
    backToTop: "KEMBALI KE ATAS ↑",
  },
  en: {
    indexTag: "03 · CONTACT & COLLABORATION",
    headline: ["Let's build dependable", "systems together."],
    subnote:
      "Open to internship opportunities, web project collaborations, and discussions around backend architecture and application security.",
    channelsHeader: "DIRECT CHANNELS",
    copyBtn: "COPY",
    copiedBtn: "COPIED ✓",
    formHeader: "SEND DIRECT MESSAGE TO GMAIL",
    formTarget: `TO · ${TARGET_EMAIL}`,
    nameLabel: "01 · YOUR NAME",
    namePlaceholder: "Your Name",
    emailLabel: "02 · YOUR EMAIL",
    emailPlaceholder: "you@email.com",
    subjectLabel: "03 · SUBJECT",
    subjectPlaceholder: "Internship Opportunity / Project Inquiry",
    messageLabel: "04 · MESSAGE",
    messagePlaceholder: "Write your message or project details here...",
    submitIdle: "SEND MESSAGE TO GMAIL",
    submitSending: "SENDING MESSAGE...",
    successTitle: "Message sent to Putradana's Gmail!",
    successActivationHint:
      "First-time setup note: check the Inbox / Spam folder of wayanijuk6166@gmail.com and click 'Activate Form' once so all future messages arrive automatically.",
    successSmtpDetail:
      "Your message has been delivered to wayanijuk6166@gmail.com.",
    fallbackGmailLink: "Or open directly in Gmail Compose ↗",
    footerRole: "INFORMATICS ENGINEERING — INSTIKI · BALI",
    backToTop: "BACK TO TOP ↑",
  },
} as const;

type SubmitStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "success"; needsFirstActivationNotice: boolean }
  | { kind: "error"; message: string };

export default function ContactSection({ lang }: ContactSectionProps) {
  const copy = CONTACT_COPY[lang];

  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [websiteHoney, setWebsiteHoney] = useState("");
  const [status, setStatus] = useState<SubmitStatus>({ kind: "idle" });

  const [leftRef, isLeftVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.1,
  });
  const [formRef, isFormVisible] = useSectionReveal<HTMLDivElement>({
    threshold: 0.1,
  });

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(TARGET_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${TARGET_EMAIL}`;
    }
  };

  const buildGmailComposeUrl = () => {
    const subj = encodeURIComponent(
      subject.trim() || `Pesan Portofolio dari ${name.trim() || "Pengunjung"}`
    );
    const body = encodeURIComponent(
      name.trim() || email.trim()
        ? `Dari: ${name.trim()} (${email.trim()})\n\n${message.trim()}`
        : message.trim()
    );
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      TARGET_EMAIL
    )}&su=${subj}&body=${body}`;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status.kind === "sending") return;

    setStatus({ kind: "sending" });

    try {
      // Step 1: Server-side security validation, rate-limit & direct TLS SMTP check
      const apiRes = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          website: websiteHoney,
        }),
      });

      const apiData = (await apiRes.json()) as {
        ok?: boolean;
        mode?: string;
        error?: string;
        payload?: {
          name: string;
          email: string;
          subject: string;
          message: string;
        };
      };

      if (!apiRes.ok || !apiData.ok) {
        setStatus({
          kind: "error",
          message:
            apiData.error ||
            (lang === "id"
              ? "Gagal mengirim pesan. Periksa kembali isian Anda."
              : "Failed to send message. Please check your inputs."),
        });
        return;
      }

      // Direct Gmail SMTP succeeded on the server (or spam honeypot silently filtered)
      if (apiData.mode === "smtp" || apiData.mode === "filtered") {
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        setStatus({ kind: "success", needsFirstActivationNotice: false });
        return;
      }

      // Step 2: Zero-key FormSubmit AJAX relay straight into wayanijuk6166@gmail.com
      const clean = apiData.payload ?? { name, email, subject, message };
      const relayRes = await fetch(
        `https://formsubmit.co/ajax/${TARGET_EMAIL}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: clean.name,
            email: clean.email,
            _replyto: clean.email,
            _subject: `[Portofolio Putradana] ${clean.subject}`,
            message: clean.message,
            _template: "table",
            _captcha: "false",
          }),
        }
      );

      const relayJson = (await relayRes.json().catch(() => ({}))) as {
        success?: string | boolean;
        message?: string;
      };

      const relayMsg = String(relayJson.message || "").toLowerCase();
      const isActivationMsg =
        relayMsg.includes("activate") || relayMsg.includes("activation");

      if (
        relayRes.ok &&
        (relayJson.success === true ||
          relayJson.success === "true" ||
          isActivationMsg)
      ) {
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        setStatus({
          kind: "success",
          needsFirstActivationNotice: isActivationMsg,
        });
        return;
      }

      throw new Error(
        relayJson.message ||
          (lang === "id"
            ? "Layanan pengiriman sedang sibuk. Gunakan tombol Gmail Compose di bawah."
            : "Delivery relay is busy. You can send directly via Gmail Compose below.")
      );
    } catch (err) {
      setStatus({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : lang === "id"
              ? "Koneksi gagal. Silakan klik tautan Gmail Compose di bawah."
              : "Connection failed. Please use the Gmail Compose link below.",
      });
    }
  };

  return (
    <section
      id="contact"
      className="satin-glass-surface relative flex w-full flex-col justify-between select-none"
    >
      <div className="mx-auto w-full max-w-[1440px] px-6 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left 5 Cols: Editorial Headline & Direct Contact Channels */}
          <div ref={leftRef} className="lg:col-span-5">
            <div
              data-visible={isLeftVisible}
              style={revealDelay(40)}
              className="reveal-glass inline-flex items-center gap-2.5 font-mono text-[10px] tracking-[0.26em] text-[#111214] uppercase sm:text-[11px]"
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#111214]" />
              <span>{copy.indexTag}</span>
            </div>

            <h2 className="mt-5 font-sans text-[clamp(2.1rem,4.3vw,3.65rem)] leading-[1.07] font-light tracking-[-0.03em] text-[#111214]">
              {copy.headline.map((line, idx) => (
                <span key={idx} className="block overflow-hidden py-1 -my-1">
                  <span
                    data-visible={isLeftVisible}
                    style={revealDelay(100 + idx * 115)}
                    className="reveal-line-inner block"
                  >
                    {line}
                  </span>
                </span>
              ))}
            </h2>

            <p
              data-visible={isLeftVisible}
              style={revealDelay(280)}
              className="reveal-glass mt-5 max-w-md text-[14.5px] leading-[1.7] text-[#2e3136]"
            >
              {copy.subnote}
            </p>

            {/* Direct Channels List: Gmail, Instagram, GitHub */}
            <div className="mt-10">
              <p
                data-visible={isLeftVisible}
                style={revealDelay(340)}
                className="reveal-glass font-mono text-[9.5px] tracking-[0.24em] text-[#4a4d52] uppercase"
              >
                {copy.channelsHeader}
              </p>

              <div
                data-visible={isLeftVisible}
                style={revealDelay(380)}
                className="reveal-rule-x mt-3 h-px w-full bg-[#111214]/[0.16]"
              />

              <div className="divide-y divide-[#111214]/[0.13] border-b border-[#111214]/[0.16]">
                {/* 1. Gmail Row (Click to Copy + Mailto) */}
                <div
                  data-visible={isLeftVisible}
                  style={revealDelay(420)}
                  className="reveal-glass flex items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] tracking-[0.22em] text-[#4a4d52] uppercase">
                      GMAIL
                    </p>
                    <a
                      href={`mailto:${TARGET_EMAIL}`}
                      data-hand-target="point"
                      data-no-stamp="true"
                      className="mt-0.5 block truncate font-sans text-[16px] text-[#111214] transition-opacity hover:opacity-70 sm:text-[17px]"
                    >
                      {TARGET_EMAIL}
                    </a>
                  </div>

                  <button
                    type="button"
                    data-hand-target="point"
                    data-no-stamp="true"
                    onClick={handleCopyEmail}
                    className={`shrink-0 cursor-pointer border px-3 py-1.5 font-mono text-[9.5px] tracking-[0.2em] uppercase transition-colors duration-200 ${
                      copied
                        ? "border-[#111214] bg-[#111214] text-[#f3f4f5]"
                        : "border-[#111214]/35 text-[#111214] hover:border-[#111214] hover:bg-[#111214] hover:text-[#f3f4f5]"
                    }`}
                  >
                    {copied ? copy.copiedBtn : copy.copyBtn}
                  </button>
                </div>

                {/* 2. Instagram Row */}
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-hand-target="point"
                  data-no-stamp="true"
                  data-visible={isLeftVisible}
                  style={revealDelay(490)}
                  className="reveal-glass group flex items-center justify-between gap-3 py-4 transition-colors hover:bg-[#111214]/[0.025]"
                >
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.22em] text-[#4a4d52] uppercase">
                      INSTAGRAM
                    </p>
                    <p className="mt-0.5 font-sans text-[16px] text-[#111214] sm:text-[17px]">
                      @ptraaaa.__
                    </p>
                  </div>
                  <span className="inline-flex h-9 w-9 items-center justify-center border border-[#111214]/25 font-mono text-[12px] text-[#111214] transition-colors group-hover:border-[#111214] group-hover:bg-[#111214] group-hover:text-[#f3f4f5]">
                    ↗
                  </span>
                </a>

                {/* 3. GitHub Row */}
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-hand-target="point"
                  data-no-stamp="true"
                  data-visible={isLeftVisible}
                  style={revealDelay(560)}
                  className="reveal-glass group flex items-center justify-between gap-3 py-4 transition-colors hover:bg-[#111214]/[0.025]"
                >
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.22em] text-[#4a4d52] uppercase">
                      GITHUB
                    </p>
                    <p className="mt-0.5 font-sans text-[16px] text-[#111214] sm:text-[17px]">
                      github.com/Putradana06
                    </p>
                  </div>
                  <span className="inline-flex h-9 w-9 items-center justify-center border border-[#111214]/25 font-mono text-[12px] text-[#111214] transition-colors group-hover:border-[#111214] group-hover:bg-[#111214] group-hover:text-[#f3f4f5]">
                    ↗
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Direct-to-Gmail Message Form Card (z-30 isolate + select-text) */}
          <div
            ref={formRef}
            data-no-stamp="true"
            className="relative z-30 isolate select-text lg:col-span-7"
          >
            <div
              data-visible={isFormVisible}
              style={revealDelay(140)}
              className="reveal-curtain border border-[#111214]/25 bg-[#f4f5f6] p-6 shadow-[0_22px_55px_-30px_rgba(17,18,20,0.28)] sm:p-9"
            >
              {/* Form Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111214]/[0.14] pb-4 font-mono text-[9.5px] tracking-[0.22em] uppercase">
                <span className="font-medium text-[#111214]">
                  {copy.formHeader}
                </span>
                <span className="inline-flex items-center gap-2 text-[#4a4d52]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#111214]" />
                  {copy.formTarget}
                </span>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                {/* Hidden Honeypot Anti-Bot Field */}
                <input
                  type="text"
                  name="website"
                  value={websiteHoney}
                  onChange={(e) => setWebsiteHoney(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                {/* Row 1: Name & Sender Email */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase"
                    >
                      {copy.nameLabel}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={copy.namePlaceholder}
                      className="mt-2 h-11 w-full border border-[#111214]/25 bg-white px-3.5 text-[14px] text-[#111214] placeholder:text-[#8b9098] focus:border-[#111214] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase"
                    >
                      {copy.emailLabel}
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={copy.emailPlaceholder}
                      className="mt-2 h-11 w-full border border-[#111214]/25 bg-white px-3.5 text-[14px] text-[#111214] placeholder:text-[#8b9098] focus:border-[#111214] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Row 2: Subject */}
                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase"
                  >
                    {copy.subjectLabel}
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={copy.subjectPlaceholder}
                    className="mt-2 h-11 w-full border border-[#111214]/25 bg-white px-3.5 text-[14px] text-[#111214] placeholder:text-[#8b9098] focus:border-[#111214] focus:outline-none"
                  />
                </div>

                {/* Row 3: Message */}
                <div>
                  <label
                    htmlFor="contact-message"
                    className="block font-mono text-[9.5px] tracking-[0.22em] text-[#4a4d52] uppercase"
                  >
                    {copy.messageLabel}
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    minLength={5}
                    maxLength={4000}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={copy.messagePlaceholder}
                    className="mt-2 w-full resize-y border border-[#111214]/25 bg-white p-3.5 text-[14px] leading-[1.65] text-[#111214] placeholder:text-[#8b9098] focus:border-[#111214] focus:outline-none"
                  />
                </div>

                {/* Status Banners (Success / Error) */}
                {status.kind === "success" && (
                  <div className="border border-[#111214] bg-[#111214] p-4 text-[#f3f4f5]">
                    <p className="font-mono text-[10.5px] font-medium tracking-[0.18em] text-[#18e2c0] uppercase">
                      ✓ {copy.successTitle}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[1.6] text-white/80">
                      {status.needsFirstActivationNotice
                        ? copy.successActivationHint
                        : copy.successSmtpDetail}
                    </p>
                  </div>
                )}

                {status.kind === "error" && (
                  <div className="border border-[#b86b6b] bg-[#fff5f5] p-3.5 text-[13px] text-[#964343]">
                    <p>{status.message}</p>
                    <a
                      href={buildGmailComposeUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block font-mono text-[10px] font-medium tracking-[0.18em] text-[#111214] uppercase underline underline-offset-4"
                    >
                      {copy.fallbackGmailLink}
                    </a>
                  </div>
                )}

                {/* Submit Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <button
                    type="submit"
                    disabled={status.kind === "sending"}
                    data-hand-target="point"
                    data-no-stamp="true"
                    className="inline-flex h-12 cursor-pointer items-center justify-center gap-3 border border-[#111214] bg-[#111214] px-7 font-mono text-[10.5px] tracking-[0.22em] text-[#f3f4f5] uppercase transition-colors duration-200 hover:border-[#262930] hover:bg-[#262930] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>
                      {status.kind === "sending"
                        ? copy.submitSending
                        : copy.submitIdle}
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>

                  <a
                    href={buildGmailComposeUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-hand-target="point"
                    data-no-stamp="true"
                    className="font-mono text-[9.5px] tracking-[0.18em] text-[#4a4d52] uppercase underline underline-offset-4 transition-colors hover:text-[#111214]"
                  >
                    {copy.fallbackGmailLink}
                  </a>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Editorial Closing Footer Bar */}
      <footer className="w-full border-t border-[#111214]/[0.14]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-6 py-5 sm:flex-row sm:items-center sm:px-10 lg:px-14">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] tracking-[0.22em] text-[#25282c] uppercase sm:text-[10px]">
            <span className="font-medium text-[#111214]">© 2026 PUTRADANA</span>
            <span className="opacity-35">·</span>
            <span>{copy.footerRole}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-[9.5px] tracking-[0.22em] text-[#111214] uppercase sm:text-[10px]">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-hand-target="point"
              data-no-stamp="true"
              className="transition-opacity hover:opacity-60"
            >
              INSTAGRAM ↗
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-hand-target="point"
              data-no-stamp="true"
              className="transition-opacity hover:opacity-60"
            >
              GITHUB ↗
            </a>
            <a
              href="#top"
              data-hand-target="point"
              data-no-stamp="true"
              className="underline underline-offset-4 transition-opacity hover:opacity-60"
            >
              {copy.backToTop}
            </a>
          </div>
        </div>
      </footer>
    </section>
  );
}
