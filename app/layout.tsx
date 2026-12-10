import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import "./minimal.css";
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
  title: "Fishboard · 釣魚日誌",
  description: "手機優先的香港個人釣魚日誌，十幾秒記低每一尾漁獲與魚種圖鑑。",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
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
