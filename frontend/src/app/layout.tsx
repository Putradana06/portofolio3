import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Putradaana — Junior Full-Stack Developer",
  description:
    "Portofolio pribadi Putradaana, Mahasiswa Teknik Informatika INSTIKI & Junior Full-Stack Developer dengan fokus arsitektur backend dan keamanan web.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#eaeced] text-[#111214] selection:bg-[#111214] selection:text-[#f2f3f4]">
        {children}
      </body>
    </html>
  );
}
