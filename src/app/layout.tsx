import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Creative Studio OS · FrameWorks Studio",
  description: "Make creativity run smoothly. Projects, people, production and profitability for video production studios.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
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
