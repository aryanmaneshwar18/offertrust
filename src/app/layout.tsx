import type { Metadata, Viewport } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://offertrust-sable.vercel.app"),
  title: {
    default: "OfferTrust | Recruitment Trust Intelligence Network",
    template: "%s | OfferTrust",
  },
  description:
    "Cryptographic offer letter verification, recruiter authorization intelligence, domain authenticity checks, and recruitment fraud defense.",
  applicationName: "OfferTrust",
  alternates: {
    canonical: "./",
  },
  openGraph: {
    title: "OfferTrust | Recruitment Trust Intelligence Network",
    description:
      "Cryptographic offer letter verification, recruiter authorization intelligence, domain authenticity checks, and recruitment fraud defense.",
    url: "https://offertrust-sable.vercel.app",
    siteName: "OfferTrust",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "OfferTrust | Recruitment Trust Intelligence Network",
    description:
      "Cryptographic offer letter verification, recruiter authorization intelligence, domain authenticity checks, and recruitment fraud defense.",
  },
  keywords: [
    "offer verification",
    "recruitment fraud detection",
    "job scam prevention",
    "recruiter verification",
    "employment trust",
  ],
  authors: [{ name: "OfferTrust Security" }],
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#080D18",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full bg-[#080D18] font-sans text-[#EAF0F8] selection:bg-[#18D5E5]/30 selection:text-[#EAF0F8]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:border focus:border-[#18D5E5] focus:bg-[#101B2D] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#EAF0F8] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "OfferTrust",
                url: "https://offertrust-sable.vercel.app",
                description:
                  "Cryptographic offer letter verification, recruiter authorization intelligence, domain authenticity checks, and recruitment fraud defense.",
                dateModified: "2026-12-01",
                sameAs: ["https://github.com/aryanmaneshwar18/offertrust"],
              },
              {
                "@context": "https://schema.org",
                "@type": "SoftwareApplication",
                name: "OfferTrust",
                applicationCategory: "SecurityApplication",
                operatingSystem: "Web",
                url: "https://offertrust-sable.vercel.app",
                description:
                  "10-stage recruitment offer verification, SHA-256 fingerprinting, domain authenticity checks, and privacy-by-default compensation transparency.",
              },
            ]),
          }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
