import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/Chrome";
import { getContent } from "@/lib/content";
import { OG_IMAGE, SITE } from "@/lib/site";

const DESCRIPTION =
  "Answers about Funhub toys and gifts: who they're for, shipping across Australia, tracking your order, store credit and returns.";

export const metadata: Metadata = {
  title: "FAQ: Viral Toys & Gifts",
  description: DESCRIPTION,
  alternates: { canonical: "/faq" },
  openGraph: { title: `${SITE.name} FAQ`, description: DESCRIPTION, url: "/faq", images: [OG_IMAGE] },
};

export default async function FaqPage() {
  const { policies } = await getContent();
  const has = (h: string) => policies.some((p) => p.handle === h);

  // Keep answers true to how the shop works. Anything about returns or delivery times lives
  // in the policies written in Shopify, so it's linked rather than repeated here.
  const faqs: { q: string; a: string; link?: { href: string; label: string } }[] = [
    {
      q: "What kind of toys do you sell?",
      a: "Fun, viral toys: the trending toys everyone's talking about on TikTok and social media, like squishies and other playful finds. We pick toys that are fun to give, fun to play with and easy to love.",
    },
    {
      q: "Who are Funhub toys for?",
      a: "Anyone who could use a smile: friends, family, partners, workmates or yourself. They make a sweet little gift for birthdays, thank-yous, cheer-ups or just because.",
    },
    {
      q: "Why is your slogan “One gift, two smiles”?",
      a: "Because the best gifts give twice: one smile when they open it, and another smile for you when you see how happy it makes them.",
    },
    {
      q: "Do you ship across Australia?",
      a: `Yes. Funhub is an Australian company and we ship Australia-wide. Orders are usually dispatched within ${SITE.dispatch}. Shipping is free on orders over $100, and the shipping cost for smaller orders is shown at checkout.`,
      link: has("shipping-policy") ? { href: "/policies/shipping-policy", label: "Read our shipping policy" } : undefined,
    },
    {
      q: "How can I track my order?",
      a: "Your order confirmation email has a link to track it. If you have an account, sign in and open My orders to see the status, tracking number and delivery updates.",
      link: { href: "/account", label: "Go to my orders" },
    },
    {
      q: "Do I need an account to buy?",
      a: "No, you can check out as a guest. An account lets you save your address, see your orders and tracking, request returns and use store credit.",
    },
    {
      q: "How does store credit work?",
      a: "Store credit is a balance in your Funhub account. Sign in before checkout and you can choose it as a payment method. You can see your balance and history in your account.",
      link: { href: "/account?tab=credit", label: "See my store credit" },
    },
    {
      q: "Can I return an item?",
      a: "We don't offer change-of-mind returns. If your item arrives faulty or damaged, or isn't what you ordered, contact us or request a return from the order in My orders, and we'll sort it out with a replacement or refund, as required by Australian Consumer Law.",
      link: has("refund-policy")
        ? { href: "/policies/refund-policy", label: "Read our refund policy" }
        : { href: "/contact", label: "Contact us" },
    },
  ];

  return (
    <>
      {/* lets Google show these answers directly in search results */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "FAQ" }]} />
      <h1 className="h1">QUESTIONS &amp; ANSWERS</h1>
      <div className="faq">
        {faqs.map((f) => (
          <details key={f.q} className="panel faq-item">
            <summary>
              <h2 className="h4">{f.q}</h2>
            </summary>
            <p>{f.a}</p>
            {f.link && (
              <Link href={f.link.href} className="text-link">
                {f.link.label} →
              </Link>
            )}
          </details>
        ))}
      </div>
      <p className="faq-more">
        Still have a question?{" "}
        <Link href="/contact" className="text-link">
          Contact us
        </Link>
      </p>
    </>
  );
}
