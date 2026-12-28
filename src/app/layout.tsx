import "@fontsource-variable/heebo";
import "./globals.css";

import type { Metadata, Viewport } from "next";

import { ConnectionNotice } from "@/components/layout/connection-notice";
import { DeviceSetup } from "@/components/layout/device-setup";
import { Opening } from "@/components/layout/opening";
import { Providers } from "@/components/layout/providers";
import { siteConfig } from "@/config/site";
import { env } from "@/lib/env";
import { splashFile, splashScreens } from "@/config/splash";
import { InstallOffer } from "@/features/install/install-offer";

const share = {
  title: siteConfig.name,
  description: siteConfig.tagline,
  images: [{ url: "/icons/share.jpg", width: 1200, height: 630, alt: siteConfig.name }],
};

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  // What WhatsApp and others show for a link to the app.
  openGraph: { ...share, type: "website", locale: "he_IL", siteName: siteConfig.name },
  twitter: { ...share, card: "summary_large_image" },
  title: {
    default: `${siteConfig.name} | ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  appleWebApp: {
    capable: true,
    title: siteConfig.name,
    statusBarStyle: "black-translucent",
    startupImage: splashScreens.map((screen) => ({
      url: splashFile(screen),
      media: `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.scale}) and (orientation: portrait)`,
    })),
  },
  // iOS shows the launch images only with this older name of `capable`.
  other: { "apple-mobile-web-app-capable": "yes" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: siteConfig.background,
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script of the opening marks this element before React starts.
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <body>
        <Opening />
        <Providers>
          {children}
          <InstallOffer />
        </Providers>
        <ConnectionNotice />
        <DeviceSetup />
      </body>
    </html>
  );
}
