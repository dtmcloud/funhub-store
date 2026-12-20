import { PageTrail } from "@/components/BackButton";
import { RETURN_REDIRECT_SCRIPT } from "@/lib/pendingPayment";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { Footer, Header, JsonLd } from "@/components/Chrome";
import MobileNav from "@/components/MobileNav";
import { OG_IMAGE, SITE, TEST_MODE } from "@/lib/site";
import { getCatalog } from "@/lib/catalog";

// Rubik (one variable file covers every weight): self-hosted, preloaded, with a size-matched
// fallback so text doesn't jump when the font arrives.
const rubik = localFont({
  src: "../node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2",
  weight: "300 900",
  display: "swap",
  variable: "--font-rubik",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} | Viral & Trending Toys Australia · ${SITE.slogan}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { type: "website", siteName: SITE.name, locale: "en_AU", url: "/", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  // test mode: keep every page out of Google until launch
  robots: TEST_MODE ? { index: false, follow: false } : { index: true, follow: true },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // use the full screen on notched phones (paired with safe-area padding)
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Shopify cart when products come from Shopify; simple browser cart for sample products
  const { source } = await getCatalog();
  return (
    <html lang="en-AU" className={rubik.variable}>
      <head>
        {/* back from Shopify checkout without paying -> /payment, before anything is drawn */}
        <script dangerouslySetInnerHTML={{ __html: RETURN_REDIRECT_SCRIPT }} />
      </head>
      <body>
        <PageTrail />
        {/* who Funhub is, for Google (brand name, logo, slogan, Australian business) */}
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${SITE.url}/#organization`,
                name: SITE.name,
                url: SITE.url,
                logo: `${SITE.url}/icon-512.png`,
                slogan: SITE.slogan,
                description: SITE.description,
                email: SITE.email,
                contactPoint: {
                  "@type": "ContactPoint",
                  contactType: "customer support",
                  email: SITE.email,
                  areaServed: "AU",
                  availableLanguage: "en",
                },
                ...(SITE.socials.length > 0 && { sameAs: SITE.socials }),
                address: { "@type": "PostalAddress", addressCountry: "AU" },
                areaServed: { "@type": "Country", name: "Australia" },
              },
              {
                "@type": "WebSite",
                "@id": `${SITE.url}/#website`,
                name: SITE.name,
                url: SITE.url,
                inLanguage: "en-AU",
                publisher: { "@id": `${SITE.url}/#organization` },
              },
            ],
          }}
        />
        <CartProvider mode={source === "shopify" ? "shopify" : "local"}>
          <a href="#main" className="skip">
            Skip to content
          </a>
          <Header />
          <main id="main" className="container main">
            {children}
          </main>
          <Footer />
          <MobileNav />
        </CartProvider>
      </body>
    </html>
  );
}
