import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FrameWorks Studio",
  description: "Projects, deliverables, resources and finances for a video production house.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geistSans.variable}>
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
