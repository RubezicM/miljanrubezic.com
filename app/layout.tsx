import type { Metadata, Viewport } from "next";
import { Parkinsans } from "next/font/google";
import type { ReactNode } from "react";
import { person, seo, skills } from "@/content/site";
import "lenis/dist/lenis.css";
import "./globals.css";

const parkinsans = Parkinsans({ subsets: ["latin", "latin-ext"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(seo.url),
  alternates: { canonical: "/" },
  title: seo.title,
  description: seo.description,
  authors: [{ name: person.name, url: person.github }],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
  },
  robots: { googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website",
    url: "/",
    siteName: person.name,
    title: seo.title,
    description: seo.description,
    locale: "en_US",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: `${person.name}. ${person.headline}` }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#e6edf2", colorScheme: "light" };

/** Tells search engines this page is about a person, and which profiles are his. */
const structured = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: seo.url,
  name: seo.title,
  mainEntity: {
    "@type": "Person",
    name: person.name,
    alternateName: "Miljan Rubezic",
    url: seo.url,
    image: `${seo.url}/og.jpg`,
    jobTitle: "Full-stack Developer",
    description: seo.description,
    email: `mailto:${person.email}`,
    sameAs: [person.github, person.linkedin],
    knowsAbout: skills,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={parkinsans.className}>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      </body>
    </html>
  );
}
