import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Slate type: codes, dates, counters and eyebrow labels, the way a clapperboard or timecode reads.
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Creative Studio OS · FrameWorks Studio",
  description: "Make creativity run smoothly. Projects, people, production and profitability for video production studios.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <StoreProvider>
          <div className="shell">
            <Sidebar />
            <main className="content">{children}</main>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
