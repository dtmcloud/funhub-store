import "server-only";
import { accountsEnabled, discoverEndpoints, type Endpoints } from "./customerAccount";

let cached: Promise<Endpoints | null> | null = null;

/** Look up Shopify's sign-in addresses once per build. null = the browser will look them up instead. */
export function buildTimeEndpoints(): Promise<Endpoints | null> {
  if (!cached) {
    cached = accountsEnabled
      ? discoverEndpoints().catch((e) => {
          console.warn(`[account] couldn't look up sign-in endpoints at build time: ${e instanceof Error ? e.message : e}`);
          return null;
        })
      : Promise.resolve(null);
  }
  return cached;
}
