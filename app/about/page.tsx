import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Chrome";

export const metadata: Metadata = {
  title: "About",
  description: "Funhub is a small Sydney team shipping squishy toys across Australia.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "About" }]} />
      <h1 className="h1">ABOUT FUNHUB</h1>
      <div className="panel prose">
        <p>
          We started Funhub because everyone deserves something to squeeze on a tough day. Every squishy is
          squeeze-tested by our team and shipped fast from Sydney.
        </p>
        <p>Replace this page with your own story, shipping policy and contact details.</p>
        <Link href="/shop" className="btn btn-primary">
          CONTINUE &#9654;
        </Link>
      </div>
    </>
  );
}
