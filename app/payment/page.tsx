import type { Metadata } from "next";
import { PendingPaymentView } from "@/components/PendingPayment";

export const metadata: Metadata = {
  title: "Your payment",
  robots: { index: false, follow: false },
};

export default function PaymentPage() {
  return (
    <>
      <h1 className="h1">YOUR PAYMENT</h1>
      <PendingPaymentView />
    </>
  );
}
