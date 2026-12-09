import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import "./fishlog.css";
import "./fishboard-home.css";
import "./island.css";
import "./redesign.css";
import "./hgss.css";
import { FishLogProvider } from "@/components/fishlog/provider";
import { JournalTheme } from "@/components/fishlog/theme";
import { LoadingProvider } from "@/components/fishlog/loading-dialog";
import Shell from "@/components/fishlog/shell";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Fishboard · 城都釣魚日誌",
  description: "HGSS 復古掌機風釣魚紀錄與香港水域圖鑑，留住每一次大物上鉤。",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-HK" suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable}`}>
        <JournalTheme>
          <LoadingProvider>
            <FishLogProvider>
              <Shell>{children}</Shell>
            </FishLogProvider>
          </LoadingProvider>
        </JournalTheme>
      </body>
    </html>
  );
}
