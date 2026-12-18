import { RETURN_REDIRECT_SCRIPT } from "@/lib/pendingPayment";
import type { Metadata, Viewport } from "next";
// Self-hosted fonts (no external font requests at runtime)
// Chakra Petch: squared, game-style headings that stay clear. Lexend: built for readability.
import "@fontsource/chakra-petch/latin-600.css";
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource/lexend/latin-400.css";
import "@fontsource/lexend/latin-600.css";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { Footer, Header, JsonLd } from "@/components/Chrome";
import MobileNav from "@/components/MobileNav";
import { SITE, TEST_MODE } from "@/lib/site";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — squishy toys & stress relief`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  openGraph: { type: "website", siteName: SITE.name, locale: "en_AU", url: "/" },
  twitter: { card: "summary_large_image" },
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
    <html lang="en-AU">
      <head>
        {/* back from Shopify checkout without paying -> /payment, before anything is drawn */}
        <script dangerouslySetInnerHTML={{ __html: RETURN_REDIRECT_SCRIPT }} />
      </head>
      <body>
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE.name,
            url: SITE.url,
            logo: `${SITE.url}/logo.svg`,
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
