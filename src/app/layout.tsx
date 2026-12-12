import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Slate type: codes, dates, counters and eyebrow labels, the way a clapperboard or timecode reads.
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Creative Studio OS · FrameWorks Studio",
  description: "Creative work. Operational clarity. Projects, people, production and profitability for video production studios.",
};

/** Fonts and the page frame only. The app shell lives in (app)/layout.tsx; public pages in (site). */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
