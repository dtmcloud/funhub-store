import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { OG_IMAGE, SITE } from "@/lib/site";

const DESCRIPTION = `Contact Funhub, an Australian squishy toy and gift shop. Email ${SITE.email} and we'll get back to you.`;

export const metadata: Metadata = {
  title: "Contact Us",
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact ${SITE.name}`, description: DESCRIPTION, url: "/contact", images: [OG_IMAGE] },
};

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: `Contact ${SITE.name}`,
          url: `${SITE.url}/contact`,
          about: { "@id": `${SITE.url}/#organization` },
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Contact us" }]} />
      <h1 className="h1">CONTACT US</h1>
      <div className="panel prose about">
        <p className="lead">We&apos;d love to hear from you.</p>
        <p>
          Questions about a gift, an order or a squishy? Send us an email and the Funhub team will get back to you as
          soon as we can.
        </p>
        <p className="contact-email">
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
        </p>
        <p className="muted small">
          Please include your order number (for example #1001) if your message is about an order.
        </p>
        <div className="order-actions">
          <Link href="/account" className="btn">
            TRACK MY ORDER
          </Link>
          <Link href="/faq" className="btn">
            READ THE FAQ
          </Link>
        </div>
      </div>
    </>
  );
}
