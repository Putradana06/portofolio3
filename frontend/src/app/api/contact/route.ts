import { NextRequest, NextResponse } from "next/server";
import tls from "node:tls";

const TARGET_GMAIL = process.env.GMAIL_TO || "wayanijuk6166@gmail.com";

// Lightweight in-memory IP rate limiter (max 5 messages / 10 minutes per IP)
const rateLimitBucket = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;

function stripHeaderCrlf(input: string): string {
  return input.replace(/[\r\n]+/g, " ").trim();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitBucket.get(ip) || []).filter(
    (t) => now - t < WINDOW_MS
  );
  if (timestamps.length >= MAX_REQUESTS) {
    rateLimitBucket.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitBucket.set(ip, timestamps);
  return true;
}

/**
 * Zero-dependency RFC-5322 TLS SMTP client for smtp.gmail.com:465
 * Active automatically whenever GMAIL_APP_PASSWORD is configured in .env.local
 */
async function sendViaGmailSmtp(params: {
  smtpUser: string;
  smtpAppPassword: string;
  toEmail: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<void> {
  const {
    smtpUser,
    smtpAppPassword,
    toEmail,
    senderName,
    senderEmail,
    subject,
    message,
  } = params;

  const cleanPass = smtpAppPassword.replace(/\s+/g, "");
  const authPlain = Buffer.from(`\0${smtpUser}\0${cleanPass}`, "utf8").toString(
    "base64"
  );

  const encodedSubject = `=?UTF-8?B?${Buffer.from(
    `[Portofolio Putradana] ${subject}`,
    "utf8"
  ).toString("base64")}?=`;

  const encodedSenderName = `=?UTF-8?B?${Buffer.from(
    `${senderName} (via Portofolio)`,
    "utf8"
  ).toString("base64")}?=`;

  const plainBody = [
    `Pesan baru dari formulir kontak website portofolio Putradana:`,
    `------------------------------------------------------------`,
    `Nama   : ${senderName}`,
    `Email  : ${senderEmail}`,
    `Subjek : ${subject}`,
    `Waktu  : ${new Date().toISOString()}`,
    `------------------------------------------------------------`,
    ``,
    message,
    ``,
  ].join("\r\n");

  const base64Body =
    Buffer.from(plainBody, "utf8")
      .toString("base64")
      .match(/.{1,76}/g)
      ?.join("\r\n") || "";

  const mimePayload = [
    `From: ${encodedSenderName} <${smtpUser}>`,
    `To: <${toEmail}>`,
    `Reply-To: "${senderName.replace(/"/g, "")}" <${senderEmail}>`,
    `Subject: ${encodedSubject}`,
    `Date: ${new Date().toUTCString()}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    ``,
    base64Body,
    `.`,
    ``,
  ].join("\r\n");

  await new Promise<void>((resolve, reject) => {
    const socket = tls.connect({
      host: "smtp.gmail.com",
      port: 465,
      servername: "smtp.gmail.com",
      timeout: 12000,
    });

    let step = 0;
    let buffer = "";
    let settled = false;

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve();
    };

    socket.on("timeout", () => finish(new Error("SMTP connection timed out")));
    socket.on("error", (err) => finish(err));

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.length < 3) continue;
        // Wait until the final line of a multi-line SMTP response (4th char is space or end)
        if (line.length >= 4 && line[3] === "-") continue;

        const code = Number(line.slice(0, 3));
        if (step === 0 && code === 220) {
          step = 1;
          socket.write("EHLO portofolio-putradana.local\r\n");
        } else if (step === 1 && code === 250) {
          step = 2;
          socket.write(`AUTH PLAIN ${authPlain}\r\n`);
        } else if (step === 2 && code === 235) {
          step = 3;
          socket.write(`MAIL FROM:<${smtpUser}>\r\n`);
        } else if (step === 3 && code === 250) {
          step = 4;
          socket.write(`RCPT TO:<${toEmail}>\r\n`);
        } else if (step === 4 && code === 250) {
          step = 5;
          socket.write("DATA\r\n");
        } else if (step === 5 && code === 354) {
          step = 6;
          socket.write(mimePayload);
        } else if (step === 6 && code === 250) {
          step = 7;
          socket.write("QUIT\r\n");
          finish();
        } else {
          finish(new Error(`SMTP error (${code}): ${line}`));
        }
      }
    });
  });
}

export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "local";

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Terlalu banyak percobaan pengiriman. Silakan tunggu beberapa menit.",
        },
        { status: 429 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;

    // Silent honeypot anti-bot trap
    const honey = typeof body.website === "string" ? body.website.trim() : "";
    if (honey.length > 0) {
      return NextResponse.json({ ok: true, mode: "filtered" });
    }

    const rawName = typeof body.name === "string" ? body.name : "";
    const rawEmail = typeof body.email === "string" ? body.email : "";
    const rawSubject = typeof body.subject === "string" ? body.subject : "";
    const rawMessage = typeof body.message === "string" ? body.message : "";

    const name = stripHeaderCrlf(rawName);
    const email = stripHeaderCrlf(rawEmail).toLowerCase();
    const subject =
      stripHeaderCrlf(rawSubject) || `Pesan Portofolio dari ${name}`;
    const message = rawMessage.trim();

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json(
        { ok: false, error: "Nama harus diisi (2–100 karakter)." },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Alamat email pengirim tidak valid." },
        { status: 400 }
      );
    }

    if (subject.length > 160) {
      return NextResponse.json(
        { ok: false, error: "Subjek terlalu panjang (maks. 160 karakter)." },
        { status: 400 }
      );
    }

    if (message.length < 5 || message.length > 4000) {
      return NextResponse.json(
        { ok: false, error: "Pesan harus berisi 5–4000 karakter." },
        { status: 400 }
      );
    }

    const smtpUser = process.env.GMAIL_USER || TARGET_GMAIL;
    const smtpAppPassword = process.env.GMAIL_APP_PASSWORD || "";

    if (smtpAppPassword.trim().length > 0) {
      await sendViaGmailSmtp({
        smtpUser,
        smtpAppPassword,
        toEmail: TARGET_GMAIL,
        senderName: name,
        senderEmail: email,
        subject,
        message,
      });

      return NextResponse.json({
        ok: true,
        mode: "smtp",
        target: TARGET_GMAIL,
      });
    }

    // Validated & rate-limited payload ready for zero-key FormSubmit AJAX relay straight to wayanijuk6166@gmail.com
    return NextResponse.json({
      ok: true,
      mode: "relay_ready",
      target: TARGET_GMAIL,
      payload: { name, email, subject, message },
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal memproses pengiriman pesan.";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
