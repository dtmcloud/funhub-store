import { Breadcrumbs } from "@/components/Chrome";
import { PendingPaymentLink } from "@/components/PendingPayment";
import type { Metadata } from "next";
import { CartView } from "@/components/CartBits";

export const metadata: Metadata = {
  title: "Cart",
  robots: { index: false, follow: true }, // keep cart out of search results
};

export default function CartPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Cart" }]} />
      <h1 className="h1">YOUR CART</h1>
      <PendingPaymentLink />
      <CartView />
    </>
  );
}
