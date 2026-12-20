import { Breadcrumbs } from "@/components/Chrome";
import type { Metadata } from "next";
import { AccountView } from "@/components/Account";
import { buildTimeEndpoints } from "@/lib/accountEndpoints";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false }, // personal pages stay out of Google
};

export default async function AccountPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Account" }]} />
      <h1 className="h1">YOUR ACCOUNT</h1>
      <AccountView endpoints={await buildTimeEndpoints()} />
    </>
  );
}
