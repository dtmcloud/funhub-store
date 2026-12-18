import type { Metadata } from "next";
import { BuyCredit } from "@/components/BuyCredit";
import { buildTimeEndpoints } from "@/lib/accountEndpoints";

export const metadata: Metadata = {
  title: "Buy store credit",
  description: "Top up your Funhub store credit and get bonus credit to spend on squishies and stress toys.",
  alternates: { canonical: "/credit" },
};

export default async function CreditPage() {
  return (
    <>
      <h1 className="h1">BUY STORE CREDIT</h1>
      <p className="muted">Top up now, get bonus credit, spend it on any squishy.</p>
      <BuyCredit endpoints={await buildTimeEndpoints()} />
    </>
  );
}
