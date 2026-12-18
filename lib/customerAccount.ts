// Shopify Customer Account API — PUBLIC client (browser) with PKCE.
// Customers sign in on Shopify's secure page (email + one-time code), come back to
// /account/callback, and the site shows their orders. No server needed.

import { SHOPIFY_DOMAIN } from "./shopify";

// Public Client ID from Shopify admin > Sales channels > Headless > Customer Account API.
// Safe to publish. Empty = accounts switched off (the Account page says "coming soon").
const DEFAULT_CLIENT_ID = "7d34e821-3819-4c26-b594-843ea6b6a087";
export const CUSTOMER_CLIENT_ID = process.env.NEXT_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID || DEFAULT_CLIENT_ID;
export const accountsEnabled = CUSTOMER_CLIENT_ID.length > 0 && SHOPIFY_DOMAIN.length > 0;

const API_VERSION = "2026-10";
// For local testing against a mock server
const DISCOVERY_BASE = process.env.NEXT_PUBLIC_CUSTOMER_DISCOVERY_BASE || `https://${SHOPIFY_DOMAIN}`;

export type Endpoints = {
  authorization: string;
  token: string;
  logout: string;
  graphql: string;
};

/** Look up Shopify's sign-in addresses (done at build time when possible, else in the browser). */
export async function discoverEndpoints(): Promise<Endpoints> {
  const [oidc, api] = await Promise.all([
    fetch(`${DISCOVERY_BASE}/.well-known/openid-configuration`).then((r) => {
      if (!r.ok) throw new Error(`openid-configuration HTTP ${r.status}`);
      return r.json();
    }),
    fetch(`${DISCOVERY_BASE}/.well-known/customer-account-api`).then((r) => {
      if (!r.ok) throw new Error(`customer-account-api HTTP ${r.status}`);
      return r.json();
    }),
  ]);
  // pin the GraphQL API version we were built and tested against
  const graphql = String(api.graphql_api).replace(/\/api\/[^/]+\/graphql/, `/api/${API_VERSION}/graphql`);
  return {
    authorization: oidc.authorization_endpoint,
    token: oidc.token_endpoint,
    logout: oidc.end_session_endpoint,
    graphql,
  };
}

// ---------- browser-only helpers ----------

const TOKENS_KEY = "funhub-customer-v1";
const PKCE_KEY = "funhub-pkce-v1";

export type Tokens = { access: string; refresh?: string; idToken?: string; expiresAt: number };

export function loadTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}
function saveTokens(t: Tokens | null) {
  try {
    if (t) localStorage.setItem(TOKENS_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOKENS_KEY);
  } catch {}
  window.dispatchEvent(new Event("funhub-account-change"));
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const randomString = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));

async function challengeFor(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

const callbackUrl = () => `${window.location.origin}/account/callback`;

/** Step 1: send the customer to Shopify's sign-in page. */
export async function startLogin(ep: Endpoints, returnTo = "/account") {
  const verifier = randomString(48);
  const state = randomString(16);
  const nonce = randomString(16);
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, nonce, returnTo }));
  const url = new URL(ep.authorization);
  url.searchParams.set("scope", "openid email customer-account-api:full");
  url.searchParams.set("client_id", CUSTOMER_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", callbackUrl());
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", await challengeFor(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  window.location.assign(url.toString());
}

/** Step 2: on /account/callback, swap the one-time code for tokens. Returns where to go next. */
export async function finishLogin(ep: Endpoints, params: URLSearchParams): Promise<string> {
  const err = params.get("error");
  if (err) throw new Error(params.get("error_description") || err);
  const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) || "null") as {
    verifier: string;
    state: string;
    returnTo: string;
  } | null;
  if (!saved) throw new Error("Sign-in session expired. Please try again.");
  if (params.get("state") !== saved.state) throw new Error("Sign-in check failed. Please try again.");
  const code = params.get("code");
  if (!code) throw new Error("No sign-in code received.");

  const res = await fetch(ep.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: CUSTOMER_CLIENT_ID,
      redirect_uri: callbackUrl(),
      code,
      code_verifier: saved.verifier,
    }),
  });
  if (!res.ok) throw new Error(`Sign-in failed (HTTP ${res.status}).`);
  const t = await res.json();
  sessionStorage.removeItem(PKCE_KEY);
  saveTokens({
    access: t.access_token,
    refresh: t.refresh_token,
    idToken: t.id_token,
    expiresAt: Date.now() + (Number(t.expires_in) || 3600) * 1000,
  });
  return saved.returnTo || "/account";
}

/** Returns a valid access token, refreshing it if needed; null if signed out. */
export async function getAccessToken(ep: Endpoints): Promise<string | null> {
  const t = loadTokens();
  if (!t) return null;
  if (Date.now() < t.expiresAt - 60_000) return t.access;
  if (!t.refresh) {
    saveTokens(null);
    return null;
  }
  const res = await fetch(ep.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", client_id: CUSTOMER_CLIENT_ID, refresh_token: t.refresh }),
  });
  if (!res.ok) {
    saveTokens(null);
    return null;
  }
  const n = await res.json();
  saveTokens({
    access: n.access_token,
    refresh: n.refresh_token || t.refresh,
    idToken: n.id_token || t.idToken,
    expiresAt: Date.now() + (Number(n.expires_in) || 3600) * 1000,
  });
  return n.access_token;
}

export function signOut(ep: Endpoints | null) {
  const t = loadTokens();
  saveTokens(null);
  if (ep?.logout && t?.idToken) {
    const url = new URL(ep.logout);
    url.searchParams.set("id_token_hint", t.idToken);
    url.searchParams.set("post_logout_redirect_uri", `${window.location.origin}/account`);
    window.location.assign(url.toString());
  } else {
    window.location.assign("/account");
  }
}

export const isSignedIn = () => !!loadTokens();

// ---------- account data ----------

export type AccountOrder = {
  id: string;
  name: string; // "#1001"
  processedAt: string;
  financialStatus: string | null;
  fulfillmentStatus: string;
  total: number;
  currency: string;
  statusPageUrl: string;
  items: { name: string; quantity: number; imageUrl?: string; variantId?: string }[];
};
export type AccountData = { firstName: string | null; email: string | null; orders: AccountOrder[] };

const ACCOUNT_QUERY = `
query Account {
  customer {
    firstName
    emailAddress { emailAddress }
    orders(first: 20, reverse: true) {
      nodes {
        id name processedAt financialStatus fulfillmentStatus statusPageUrl
        totalPrice { amount currencyCode }
        lineItems(first: 10) { nodes { name quantity variantId image { url } } }
      }
    }
  }
}`;

export async function fetchAccount(ep: Endpoints, token: string): Promise<AccountData> {
  const res = await fetch(ep.graphql, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify({ query: ACCOUNT_QUERY }),
  });
  if (res.status === 401) {
    saveTokens(null);
    throw new Error("Your sign-in expired. Please sign in again.");
  }
  if (!res.ok) throw new Error(`Couldn't load your account (HTTP ${res.status}).`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e: { message: string }) => e.message).join("; "));
  const c = json.data.customer;
  return {
    firstName: c.firstName,
    email: c.emailAddress?.emailAddress ?? null,
    orders: c.orders.nodes.map(
      (o: {
        id: string;
        name: string;
        processedAt: string;
        financialStatus: string | null;
        fulfillmentStatus: string;
        statusPageUrl: string;
        totalPrice: { amount: string; currencyCode: string };
        lineItems: { nodes: { name: string; quantity: number; variantId: string | null; image: { url: string } | null }[] };
      }) => ({
        id: o.id,
        name: o.name,
        processedAt: o.processedAt,
        financialStatus: o.financialStatus,
        fulfillmentStatus: o.fulfillmentStatus,
        total: Number(o.totalPrice.amount),
        currency: o.totalPrice.currencyCode,
        statusPageUrl: o.statusPageUrl,
        items: o.lineItems.nodes.map((li) => ({
          name: li.name,
          quantity: li.quantity,
          imageUrl: li.image?.url,
          variantId: li.variantId ?? undefined,
        })),
      }),
    ),
  };
}
