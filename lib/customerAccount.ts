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
  // the one-time code can only be used once: forget the saved session now, whatever happens
  sessionStorage.removeItem(PKCE_KEY);
  if (!res.ok) {
    let reason = "";
    try {
      const body = await res.text();
      try {
        const j = JSON.parse(body);
        reason = [j.error, j.error_description].filter(Boolean).join(": ");
      } catch {
        reason = body.slice(0, 200);
      }
    } catch {}
    throw new Error(
      `Sign-in failed (HTTP ${res.status})${reason ? ` — ${reason}` : ""}. Site: ${window.location.origin}, callback: ${callbackUrl()}`,
    );
  }
  const t = await res.json();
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
// Everything below reads or changes data that SHOPIFY keeps. The site stores nothing:
// no balances, no addresses, no orders. A customer can only ever see and change their own.

type GqlError = { message: string };

async function gql<T>(ep: Endpoints, token: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch(ep.graphql, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 401) {
    saveTokens(null);
    throw new Error("Your sign-in expired. Please sign in again.");
  }
  if (!res.ok) throw new Error(`Couldn't reach your account (HTTP ${res.status}).`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e: GqlError) => e.message).join("; "));
  return json.data as T;
}

/** Runs a mutation and turns Shopify's userErrors into a thrown error. */
async function mutate<T>(
  ep: Endpoints,
  token: string,
  field: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const data = await gql<Record<string, T & { userErrors?: GqlError[] }>>(ep, token, query, variables);
  const payload = data[field];
  if (payload?.userErrors?.length) throw new Error(payload.userErrors.map((e) => e.message).join("; "));
  return payload;
}

type Money = { amount: string; currencyCode: string };
const num = (m: Money | null | undefined) => (m ? Number(m.amount) : 0);

export type Address = {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  zoneCode: string; // state, e.g. NSW
  zip: string;
  countryCode: string; // AU
  phoneNumber: string;
  formatted: string[];
  isDefault: boolean;
};
export type AddressInput = Omit<Address, "id" | "formatted" | "isDefault">;

export type Tracking = { company: string | null; number: string | null; url: string | null };
export type Shipment = {
  status: string | null; // latest carrier status, e.g. IN_TRANSIT
  estimatedDeliveryAt: string | null;
  tracking: Tracking[];
  events: { status: string; happenedAt: string }[];
};
export type OrderReturn = { name: string; status: string; createdAt: string | null; declineNote: string | null };

export type AccountOrder = {
  id: string;
  name: string; // "#1001"
  processedAt: string;
  financialStatus: string | null;
  fulfillmentStatus: string;
  cancelledAt: string | null;
  total: number;
  currency: string;
  statusPageUrl: string;
  items: { name: string; quantity: number; imageUrl?: string; variantId?: string }[];
};

export type AccountData = {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  emailMarketing: string | null; // SUBSCRIBED, NOT_SUBSCRIBED...
  addresses: Address[];
  orders: AccountOrder[];
  limited: boolean; // true = Shopify refused the full query, showing basics only
};

const ADDRESS_FIELDS = `id firstName lastName company address1 address2 city zoneCode zip countryCode phoneNumber formatted(withName: true)`;

// Kept deliberately small: Shopify rejects requests that ask for too much at once.
// Per-order tracking/returns/refunds load separately when the customer opens an order.
const ACCOUNT_QUERY = `
query Account {
  customer {
    firstName lastName
    emailAddress { emailAddress marketingState }
    defaultAddress { id }
    addresses(first: 10) { nodes { ${ADDRESS_FIELDS} } }
    orders(first: 15, reverse: true) {
      nodes {
        id name processedAt financialStatus fulfillmentStatus cancelledAt statusPageUrl
        totalPrice { amount currencyCode }
        lineItems(first: 10) { nodes { name quantity variantId image { url(transform: { maxWidth: 160, maxHeight: 160 }) } } }
      }
    }
  }
}`;

// Fallback if the full account query is refused: the original, proven-small query.
const ACCOUNT_QUERY_MIN = `
query AccountMin {
  customer {
    firstName
    emailAddress { emailAddress }
    orders(first: 10, reverse: true) {
      nodes {
        id name processedAt financialStatus fulfillmentStatus statusPageUrl
        totalPrice { amount currencyCode }
        lineItems(first: 10) { nodes { name quantity variantId image { url(transform: { maxWidth: 160, maxHeight: 160 }) } } }
      }
    }
  }
}`;

type RawAddress = Omit<Address, "isDefault" | "formatted"> & { formatted: string[] };
type RawOrder = {
  id: string;
  name: string;
  processedAt: string;
  financialStatus: string | null;
  fulfillmentStatus: string;
  cancelledAt?: string | null;
  statusPageUrl: string;
  totalPrice: Money;
  lineItems: { nodes: { name: string; quantity: number; variantId: string | null; image: { url: string } | null }[] };
};
type RawCustomer = {
  firstName: string | null;
  lastName?: string | null;
  emailAddress: { emailAddress: string | null; marketingState?: string } | null;
  defaultAddress?: { id: string } | null;
  addresses?: { nodes: RawAddress[] };
  orders: { nodes: RawOrder[] };
};

const toAddress = (a: RawAddress, defaultId: string | null): Address => ({
  id: a.id,
  firstName: a.firstName ?? "",
  lastName: a.lastName ?? "",
  company: a.company ?? "",
  address1: a.address1 ?? "",
  address2: a.address2 ?? "",
  city: a.city ?? "",
  zoneCode: a.zoneCode ?? "",
  zip: a.zip ?? "",
  countryCode: a.countryCode ?? "AU",
  phoneNumber: a.phoneNumber ?? "",
  formatted: a.formatted ?? [],
  isDefault: a.id === defaultId,
});

const toOrder = (o: RawOrder): AccountOrder => ({
  id: o.id,
  name: o.name,
  processedAt: o.processedAt,
  financialStatus: o.financialStatus,
  fulfillmentStatus: o.fulfillmentStatus,
  cancelledAt: o.cancelledAt ?? null,
  total: num(o.totalPrice),
  currency: o.totalPrice.currencyCode,
  statusPageUrl: o.statusPageUrl,
  items: o.lineItems.nodes.map((li) => ({
    name: li.name,
    quantity: li.quantity,
    imageUrl: li.image?.url,
    variantId: li.variantId ?? undefined,
  })),
});

export async function fetchAccount(ep: Endpoints, token: string): Promise<AccountData> {
  let c: RawCustomer;
  let limited = false;
  try {
    c = (await gql<{ customer: RawCustomer }>(ep, token, ACCOUNT_QUERY)).customer;
  } catch (e) {
    if (e instanceof Error && /sign-in expired/i.test(e.message)) throw e;
    console.warn("[account] full query failed, using basic one:", e);
    c = (await gql<{ customer: RawCustomer }>(ep, token, ACCOUNT_QUERY_MIN)).customer;
    limited = true;
  }
  const defaultId = c.defaultAddress?.id ?? null;
  const addresses = (c.addresses?.nodes ?? [])
    .map((a) => toAddress(a, defaultId))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  return {
    firstName: c.firstName,
    lastName: c.lastName ?? null,
    email: c.emailAddress?.emailAddress ?? null,
    emailMarketing: c.emailAddress?.marketingState ?? null,
    addresses,
    limited,
    orders: c.orders.nodes.map(toOrder),
  };
}

// ---------- one order's details (loaded when the customer opens it) ----------

export type OrderDetail = {
  shippingAddress: string[];
  totalRefunded: number;
  shipments: Shipment[];
  returns: OrderReturn[];
  refunds: { createdAt: string | null; amount: number }[];
  refundPolicyUrl: string | null;
};

const ORDER_DETAIL_QUERY = `
query OrderDetail($id: ID!) {
  order(id: $id) {
    totalRefunded { amount currencyCode }
    shippingAddress { formatted(withName: true) }
    fulfillments(first: 3) {
      nodes {
        latestShipmentStatus estimatedDeliveryAt
        trackingInformation { company number url }
        events(first: 8) { nodes { status happenedAt } }
      }
    }
    returns(first: 3) { nodes { name status createdAt decline { note } } }
    refunds { createdAt totalRefunded { amount currencyCode } }
  }
}`;

const POLICY_QUERY = `query Policies { shop { shopPolicies { handle url } } }`;

export async function fetchOrderDetail(ep: Endpoints, token: string, orderId: string): Promise<OrderDetail> {
  const [d, pol] = await Promise.all([
    gql<{
      order: {
        totalRefunded: Money;
        shippingAddress: { formatted: string[] } | null;
        fulfillments: {
          nodes: {
            latestShipmentStatus: string | null;
            estimatedDeliveryAt: string | null;
            trackingInformation: Tracking[];
            events: { nodes: { status: string; happenedAt: string }[] };
          }[];
        };
        returns: { nodes: { name: string; status: string; createdAt: string | null; decline: { note: string | null } | null }[] };
        refunds: { createdAt: string | null; totalRefunded: Money }[];
      } | null;
    }>(ep, token, ORDER_DETAIL_QUERY, { id: orderId }),
    gql<{ shop: { shopPolicies: { handle: string; url: string }[] } }>(ep, token, POLICY_QUERY).catch(() => null),
  ]);
  const o = d.order;
  if (!o) throw new Error("Order not found.");
  return {
    shippingAddress: o.shippingAddress?.formatted ?? [],
    totalRefunded: num(o.totalRefunded),
    shipments: o.fulfillments.nodes.map((f) => ({
      status: f.latestShipmentStatus,
      estimatedDeliveryAt: f.estimatedDeliveryAt,
      tracking: f.trackingInformation,
      events: [...f.events.nodes].sort((a, b) => b.happenedAt.localeCompare(a.happenedAt)),
    })),
    returns: o.returns.nodes.map((r) => ({ name: r.name, status: r.status, createdAt: r.createdAt, declineNote: r.decline?.note ?? null })),
    refunds: o.refunds.map((r) => ({ createdAt: r.createdAt, amount: num(r.totalRefunded) })),
    refundPolicyUrl: pol?.shop.shopPolicies.find((p) => p.handle === "refund-policy")?.url ?? null,
  };
}

// ---------- store credit (read-only: only Shopify admin can add or remove credit) ----------

export type CreditTransaction = {
  kind: "credit" | "debit" | "refund" | "expired";
  amount: number;
  balanceAfter: number;
  createdAt: string;
  event: string; // ADJUSTMENT, ORDER_PAYMENT, ORDER_REFUND...
  expiresAt: string | null;
};
export type StoreCredit = { balance: number; currency: string; transactions: CreditTransaction[] };
/** Why store credit couldn't load (shown on the Credit tab so it can be fixed in Shopify). */
export let lastCreditError = "";

const CREDIT_QUERY = `
query StoreCredit {
  customer {
    storeCreditAccounts(first: 5) {
      nodes {
        balance { amount currencyCode }
        transactions(first: 30, reverse: true) {
          nodes {
            __typename
            amount { amount currencyCode }
            balanceAfterTransaction { amount currencyCode }
            createdAt
            event
            ... on StoreCreditAccountCreditTransaction { expiresAt }
          }
        }
      }
    }
  }
}`;

const KIND: Record<string, CreditTransaction["kind"]> = {
  StoreCreditAccountCreditTransaction: "credit",
  StoreCreditAccountDebitTransaction: "debit",
  StoreCreditAccountDebitRevertTransaction: "refund",
  StoreCreditAccountExpirationTransaction: "expired",
};

/** Returns null if store credit isn't switched on for the site (missing permission) — the rest of the account still works. */
export async function fetchStoreCredit(ep: Endpoints, token: string): Promise<StoreCredit | null> {
  try {
    const d = await gql<{
      customer: {
        storeCreditAccounts: {
          nodes: {
            balance: Money;
            transactions: {
              nodes: {
                __typename: string;
                amount: Money;
                balanceAfterTransaction: Money;
                createdAt: string;
                event: string;
                expiresAt?: string | null;
              }[];
            };
          }[];
        };
      };
    }>(ep, token, CREDIT_QUERY);
    const accounts = d.customer.storeCreditAccounts.nodes;
    const aud = accounts.find((a) => a.balance.currencyCode === "AUD") ?? accounts[0];
    if (!aud) return { balance: 0, currency: "AUD", transactions: [] };
    return {
      balance: num(aud.balance),
      currency: aud.balance.currencyCode,
      transactions: aud.transactions.nodes
        .map((t) => ({
          kind: KIND[t.__typename] ?? "credit",
          amount: Math.abs(num(t.amount)),
          balanceAfter: num(t.balanceAfterTransaction),
          createdAt: t.createdAt,
          event: t.event,
          expiresAt: t.expiresAt ?? null,
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  } catch (e) {
    lastCreditError = e instanceof Error ? e.message : String(e);
    console.warn("[account] store credit failed:", lastCreditError);
    return null;
  }
}

// ---------- profile, newsletter, addresses ----------

export function updateName(ep: Endpoints, token: string, firstName: string, lastName: string) {
  return mutate(
    ep,
    token,
    "customerUpdate",
    `mutation($input: CustomerUpdateInput!) { customerUpdate(input: $input) { customer { firstName } userErrors { field message } } }`,
    { input: { firstName, lastName } },
  );
}

export function setNewsletter(ep: Endpoints, token: string, on: boolean) {
  const field = on ? "customerEmailMarketingSubscribe" : "customerEmailMarketingUnsubscribe";
  return mutate(ep, token, field, `mutation { ${field} { emailAddress { marketingState } userErrors { field message } } }`);
}

/** Australian mobile/landline to +61 format, which Shopify requires. */
export function toE164(phone: string) {
  const p = phone.replace(/[^\d+]/g, "");
  if (!p) return "";
  if (p.startsWith("+")) return p;
  if (p.startsWith("61")) return `+${p}`;
  if (p.startsWith("0")) return `+61${p.slice(1)}`;
  return `+61${p}`;
}

const cleanAddress = (a: AddressInput) => ({
  firstName: a.firstName.trim(),
  lastName: a.lastName.trim(),
  company: a.company.trim(),
  address1: a.address1.trim(),
  address2: a.address2.trim(),
  city: a.city.trim(),
  zoneCode: a.zoneCode,
  zip: a.zip.trim(),
  countryCode: a.countryCode || "AU",
  phoneNumber: toE164(a.phoneNumber),
});

export function createAddress(ep: Endpoints, token: string, a: AddressInput, makeDefault: boolean) {
  return mutate(
    ep,
    token,
    "customerAddressCreate",
    `mutation($address: CustomerAddressInput!, $def: Boolean) {
      customerAddressCreate(address: $address, defaultAddress: $def) { customerAddress { id } userErrors { field message } }
    }`,
    { address: cleanAddress(a), def: makeDefault },
  );
}

export function updateAddress(ep: Endpoints, token: string, id: string, a: AddressInput | null, makeDefault: boolean | null) {
  return mutate(
    ep,
    token,
    "customerAddressUpdate",
    `mutation($id: ID!, $address: CustomerAddressInput, $def: Boolean) {
      customerAddressUpdate(addressId: $id, address: $address, defaultAddress: $def) { customerAddress { id } userErrors { field message } }
    }`,
    { id, address: a ? cleanAddress(a) : null, def: makeDefault },
  );
}

export function deleteAddress(ep: Endpoints, token: string, id: string) {
  return mutate(
    ep,
    token,
    "customerAddressDelete",
    `mutation($id: ID!) { customerAddressDelete(addressId: $id) { deletedAddressId userErrors { field message } } }`,
    { id },
  );
}

// ---------- returns / refund requests ----------

export type Returnable = {
  lineItemId: string;
  name: string;
  imageUrl?: string;
  quantity: number; // how many can still be returned
  reasons: { id: string; name: string }[];
};
export type ReturnOptions = { items: Returnable[]; notAllowed: string | null };

const RETURN_INFO_QUERY = `
query ReturnInfo($id: ID!) {
  order(id: $id) {
    returnInformation {
      nonReturnableSummary { summaryMessage }
      returnableLineItems(first: 20) {
        nodes {
          quantity
          lineItem {
            id name image { url(transform: { maxWidth: 160, maxHeight: 160 }) }
            suggestedReturnReasonDefinitions(first: 15) { nodes { id name deleted } }
          }
        }
      }
    }
  }
}`;

/** What can be returned from this order, and the store's return reasons (both set in Shopify). */
export async function fetchReturnOptions(ep: Endpoints, token: string, orderId: string): Promise<ReturnOptions> {
  const d = await gql<{
    order: {
      returnInformation: {
        nonReturnableSummary: { summaryMessage: string | null } | null;
        returnableLineItems: {
          nodes: {
            quantity: number;
            lineItem: {
              id: string;
              name: string;
              image: { url: string } | null;
              suggestedReturnReasonDefinitions: { nodes: { id: string; name: string; deleted: boolean }[] } | null;
            };
          }[];
        };
      };
    } | null;
  }>(ep, token, RETURN_INFO_QUERY, { id: orderId });
  const info = d.order?.returnInformation;
  const items = (info?.returnableLineItems.nodes ?? [])
    .filter((n) => n.quantity > 0)
    .map((n) => ({
      lineItemId: n.lineItem.id,
      name: n.lineItem.name,
      imageUrl: n.lineItem.image?.url,
      quantity: n.quantity,
      reasons: (n.lineItem.suggestedReturnReasonDefinitions?.nodes ?? []).filter((r) => !r.deleted),
    }));
  return { items, notAllowed: items.length ? null : info?.nonReturnableSummary?.summaryMessage || "This order can't be returned online." };
}

export type ReturnRequestLine = { lineItemId: string; quantity: number; reasonId?: string; note?: string };

/** Sends a return request. Shopify puts it in your admin as "Return requested" — you approve or decline it there. */
export function requestReturn(ep: Endpoints, token: string, orderId: string, lines: ReturnRequestLine[]) {
  return mutate<{ return: { name: string; status: string } | null }>(
    ep,
    token,
    "orderRequestReturn",
    `mutation($orderId: ID!, $lines: [RequestedLineItemInput!]!) {
      orderRequestReturn(orderId: $orderId, requestedLineItems: $lines) { return { name status } userErrors { field message } }
    }`,
    {
      orderId,
      lines: lines.map((l) => ({
        lineItemId: l.lineItemId,
        quantity: l.quantity,
        ...(l.reasonId ? { returnReasonDefinitionId: l.reasonId } : {}),
        ...(l.note ? { customerNote: l.note.slice(0, 300) } : {}),
      })),
    },
  );
}

// ---------- newest order (used to confirm a checkout went through) ----------

const LATEST_ORDER_QUERY = `
query LatestOrder {
  customer { orders(first: 1, reverse: true) { nodes { id name processedAt } } }
}`;

export async function fetchLatestOrder(ep: Endpoints, token: string) {
  const d = await gql<{ customer: { orders: { nodes: { id: string; name: string; processedAt: string }[] } } }>(
    ep,
    token,
    LATEST_ORDER_QUERY,
  );
  return d.customer.orders.nodes[0] ?? null;
}

/** A valid access token if the customer is signed in (renews an expired one), else undefined. */
let cachedEndpoints: Promise<Endpoints> | null = null;
export function sharedEndpoints() {
  cachedEndpoints ??= discoverEndpoints().catch((e) => {
    cachedEndpoints = null;
    throw e;
  });
  return cachedEndpoints;
}
export async function signedInToken(): Promise<string | undefined> {
  const t = loadTokens();
  if (!t) return undefined;
  if (Date.now() < t.expiresAt - 60_000) return t.access;
  try {
    return (await getAccessToken(await sharedEndpoints())) ?? undefined;
  } catch {
    return undefined;
  }
}
