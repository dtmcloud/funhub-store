import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { OG_IMAGE, SITE } from "@/lib/site";

const DESCRIPTION =
  "Funhub is an Australian company making fun, squishy toys for the people you love. One gift, two smiles: one when they open it, and one when you see them smile.";

export const metadata: Metadata = {
  title: { absolute: `About ${SITE.name} | ${SITE.slogan}` },
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: { title: `About ${SITE.name}`, description: DESCRIPTION, url: "/about", images: [OG_IMAGE] },
};

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: `About ${SITE.name}`,
          url: `${SITE.url}/about`,
          description: DESCRIPTION,
          about: { "@id": `${SITE.url}/#organization` },
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "About us" }]} />
      <p className="eyebrow">ABOUT FUNHUB</p>
      <h1 className="h1">ONE GIFT, TWO SMILES</h1>

      <div className="panel prose about">
        <p className="lead">
          Funhub is a small Australian company with a simple idea: a little toy can make a big day for someone you love.
        </p>
        <p>
          We believe the best gifts give twice. The first smile comes when they open it. The second smile is yours, when
          you see how happy it makes them. That&apos;s why our promise is <strong>one gift, two smiles</strong>.
        </p>
        <p>
          A soft, squishy toy says &ldquo;I was thinking of you&rdquo; without needing any words. It&apos;s the perfect
          little thank-you, a cheer-up after a long week, a surprise for a birthday, or a gift just because.
        </p>
        <p>
          We pick every toy to be fun, cheerful and easy to love, so it can sit on a desk, ride along in a bag, and bring
          a smile every time it&apos;s squeezed.
        </p>
        <p>Thank you for letting us be part of your happy moments.</p>
        <p className="about-sign">With love, the Funhub team</p>
        <Link href="/shop" className="btn btn-primary">
          FIND A GIFT
        </Link>
      </div>
    </>
  );
}
