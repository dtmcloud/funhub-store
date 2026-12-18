import type { Metadata } from "next";
import { AccountCallback } from "@/components/Account";
import { buildTimeEndpoints } from "@/lib/accountEndpoints";

export const metadata: Metadata = { title: "Signing in", robots: { index: false, follow: false } };

export default async function CallbackPage() {
  return <AccountCallback endpoints={await buildTimeEndpoints()} />;
}
