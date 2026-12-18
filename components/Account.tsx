"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import {
  accountsEnabled,
  CUSTOMER_CLIENT_ID,
  createAddress,
  deleteAddress,
  discoverEndpoints,
  fetchAccount,
  fetchOrderDetail,
  fetchReturnOptions,
  fetchStoreCredit,
  finishLogin,
  getAccessToken,
  requestReturn,
  setNewsletter,
  signOut,
  startLogin,
  updateAddress,
  updateName,
  lastCreditError,
  type AccountData,
  type AccountOrder,
  type Address,
  type AddressInput,
  type Endpoints,
  type OrderDetail,
  type ReturnOptions,
  type StoreCredit,
} from "@/lib/customerAccount";
import { formatPrice } from "@/lib/products";

/** Endpoints are looked up at build time; if that wasn't possible, look them up now. */
export function useEndpoints(initial: Endpoints | null) {
  const [ep, setEp] = useState<Endpoints | null>(initial);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (ep || !accountsEnabled) return;
    discoverEndpoints()
      .then(setEp)
      .catch(() => setErr("Accounts are temporarily unavailable. Please try again later."));
  }, [ep]);
  return { ep, err };
}

const pretty = (s: string | null) =>
  s
    ? s
        .toLowerCase()
        .split("_")
        .map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w))
        .join(" ")
    : "";

const dateFmt = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
const dateTimeFmt = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

type Tab = "orders" | "credit" | "addresses" | "profile";
const TABS: { id: Tab; label: string }[] = [
  { id: "orders", label: "ORDERS" },
  { id: "credit", label: "CREDIT" },
  { id: "addresses", label: "ADDRESS" },
  { id: "profile", label: "PROFILE" },
];

const AU_STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

const SHIP_STATUS: Record<string, string> = {
  LABEL_PRINTED: "Label printed",
  LABEL_PURCHASED: "Label created",
  CONFIRMED: "Confirmed",
  CARRIER_PICKED_UP: "Picked up by courier",
  IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery",
  ATTEMPTED_DELIVERY: "Delivery attempted",
  DELAYED: "Delayed",
  DELIVERED: "Delivered",
  FAILURE: "Delivery problem",
  READY_FOR_PICKUP: "Ready for pickup",
  PICKED_UP: "Picked up",
};

const CREDIT_EVENT: Record<string, string> = {
  ADJUSTMENT: "Added by Funhub",
  ORDER_PAYMENT: "Spent on an order",
  ORDER_REFUND: "Refund to credit",
  ORDER_CANCELLATION: "Order cancelled",
  PAYMENT_FAILURE: "Payment failed, returned",
  PAYMENT_RETURNED: "Payment returned",
  RECURRING_PAYMENT: "Subscription payment",
  TAX_FINALIZATION: "Tax adjustment",
};

function errText(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}

export function AccountView({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep, err } = useEndpoints(endpoints);
  const [state, setState] = useState<"loading" | "signed-out" | "ready" | "error">("loading");
  const [data, setData] = useState<AccountData | null>(null);
  const [credit, setCredit] = useState<StoreCredit | null>(null);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<Tab>("orders");

  const load = useCallback(async () => {
    if (!ep) return;
    try {
      const token = await getAccessToken(ep);
      if (!token) return setState("signed-out");
      const [d, c] = await Promise.all([fetchAccount(ep, token), fetchStoreCredit(ep, token)]);
      setData(d);
      setCredit(c);
      setState("ready");
    } catch (e) {
      setMessage(errText(e, "Couldn't load your account."));
      setState("error");
    }
  }, [ep]);

  useEffect(() => {
    if (!accountsEnabled || !ep) return;
    load();
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, [ep, load]);

  /** Runs one request to Shopify with a fresh token. */
  const call = useCallback(
    async <T,>(fn: (ep: Endpoints, token: string) => Promise<T>): Promise<T> => {
      if (!ep) throw new Error("Accounts unavailable.");
      const token = await getAccessToken(ep);
      if (!token) {
        setState("signed-out");
        throw new Error("Please sign in again.");
      }
      return fn(ep, token);
    },
    [ep],
  );
  /** Every change goes straight to Shopify, then we reload what Shopify has. */
  const withToken = useCallback(
    async (fn: (ep: Endpoints, token: string) => Promise<unknown>) => {
      await call(fn);
      await load();
    },
    [call, load],
  );

  if (!accountsEnabled) {
    return (
      <div className="panel center">
        <p className="h3">ACCOUNTS ARE COMING SOON</p>
        <p className="muted">Your order confirmation email has a link to track your order.</p>
        <Link href="/shop" className="btn btn-primary">
          KEEP SHOPPING
        </Link>
      </div>
    );
  }
  if (err) return <p className="warn-text">{err}</p>;
  if (!ep || state === "loading") return <p className="muted">Loading your account...</p>;

  if (state === "signed-out" || state === "error") {
    return (
      <div className="panel center account-signin">
        <p className="h3">SIGN IN OR CREATE AN ACCOUNT</p>
        <p className="muted">
          Just enter your email and we&apos;ll send you a one-time code: no password needed. New here? Your account is
          created automatically. Track deliveries, save your address, see your store credit and request returns.
        </p>
        {state === "error" && message && <p className="warn-text small">{message}</p>}
        <button type="button" className="btn btn-primary" onClick={() => startLogin(ep)}>
          CONTINUE WITH EMAIL
        </button>
        <SignInCheck ep={ep} />
      </div>
    );
  }

  const d = data!;
  return (
    <div className="account">
      <div className="panel account-head">
        <div>
          <p className="h3">HI{d.firstName ? ` ${d.firstName.toUpperCase()}` : ""}!</p>
          {d.email && <p className="muted small">{d.email}</p>}
          {credit && credit.balance > 0 && (
            <button type="button" className="credit-pill" onClick={() => setTab("credit")}>
              STORE CREDIT {formatPrice(credit.balance)}
            </button>
          )}
        </div>
        <button type="button" className="link-btn" onClick={() => signOut(ep)}>
          SIGN OUT
        </button>
      </div>

      <div className="account-tabs" role="tablist" aria-label="Account sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`account-tab${tab === t.id ? " on" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {d.limited && (
        <p className="muted small">Some account features are switched off in Shopify right now, so you&apos;re seeing the basics.</p>
      )}
      {tab === "orders" && <OrdersTab data={d} withToken={withToken} call={call} />}
      {tab === "credit" && <CreditTab credit={credit} />}
      {tab === "addresses" && <AddressesTab addresses={d.addresses} withToken={withToken} />}
      {tab === "profile" && <ProfileTab data={d} withToken={withToken} />}
    </div>
  );
}

/** Shows what the site sends to Shopify, so it can be compared with the Customer Account API settings. */
function SignInCheck({ ep }: { ep: Endpoints }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;
  return (
    <details className="signin-check small">
      <summary>Trouble signing in?</summary>
      <p className="muted">These must match Shopify admin &gt; Headless &gt; Customer Account API:</p>
      <dl>
        <dt>Client ID</dt>
        <dd>{CUSTOMER_CLIENT_ID}</dd>
        <dt>Callback URI</dt>
        <dd>{origin}/account/callback</dd>
        <dt>JavaScript origin</dt>
        <dd>{origin}</dd>
        <dt>Logout URI</dt>
        <dd>{origin}/account</dd>
        <dt>Sign-in page</dt>
        <dd>{new URL(ep.authorization).host + new URL(ep.authorization).pathname}</dd>
      </dl>
    </details>
  );
}

type WithToken = (fn: (ep: Endpoints, token: string) => Promise<unknown>) => Promise<void>;
type Call = <T>(fn: (ep: Endpoints, token: string) => Promise<T>) => Promise<T>;

// ---------------- ORDERS ----------------

function orderHeadline(o: AccountOrder, det?: OrderDetail) {
  if (o.cancelledAt) return { text: "Cancelled", tone: "bad" };
  const openReturn = det?.returns.find((r) => r.status === "REQUESTED" || r.status === "OPEN");
  if (openReturn) return { text: openReturn.status === "REQUESTED" ? "Return requested" : "Return approved", tone: "alt" };
  const s = det?.shipments.find((x) => x.status)?.status;
  if (s) return { text: SHIP_STATUS[s] ?? pretty(s), tone: s === "DELIVERED" ? "ok" : s === "FAILURE" || s === "DELAYED" ? "bad" : "" };
  if (o.fulfillmentStatus === "FULFILLED") return { text: "Shipped", tone: "" };
  if (o.fulfillmentStatus === "UNFULFILLED") return { text: "Packing your order", tone: "" };
  return { text: pretty(o.fulfillmentStatus), tone: "" };
}

function OrdersTab({ data, withToken, call }: { data: AccountData; withToken: WithToken; call: Call }) {
  const { addVariants, mode } = useCart();
  const router = useRouter();
  const [buying, setBuying] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(data.orders[0]?.id ?? null);
  const [returning, setReturning] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, OrderDetail | "loading" | "error">>({});

  const loadDetail = useCallback(
    (id: string, force = false) => {
      setDetails((prev) => {
        if (!force && prev[id] && prev[id] !== "error") return prev;
        call((ep, t) => fetchOrderDetail(ep, t, id))
          .then((det) => setDetails((p) => ({ ...p, [id]: det })))
          .catch((e) => {
            console.warn("[account] order details failed:", e);
            setDetails((p) => ({ ...p, [id]: "error" }));
          });
        return { ...prev, [id]: "loading" };
      });
    },
    [call],
  );
  useEffect(() => {
    if (open) loadDetail(open);
  }, [open, loadDetail]);

  if (data.orders.length === 0) {
    return (
      <div className="panel center">
        <p className="h3">NO ORDERS YET</p>
        <p className="muted">Your squishies will show up here after your first order.</p>
        <Link href="/shop" className="btn btn-primary">
          START SHOPPING
        </Link>
      </div>
    );
  }

  return (
    <ul className="orders">
      {data.orders.map((o) => {
        const reorder = o.items.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId!, qty: i.quantity }));
        const raw = details[o.id];
        const det = typeof raw === "object" ? raw : undefined;
        const head = orderHeadline(o, det);
        const isOpen = open === o.id;
        const shipments = det?.shipments ?? [];
        const tracking = shipments.flatMap((s) => s.tracking).filter((t) => t.number || t.url);
        const eta = shipments.find((s) => s.estimatedDeliveryAt && s.status !== "DELIVERED")?.estimatedDeliveryAt;
        const events = shipments.flatMap((s) => s.events).sort((a, b) => b.happenedAt.localeCompare(a.happenedAt));
        const returns = det?.returns ?? [];
        const refunds = det?.refunds ?? [];
        return (
          <li key={o.id} className="panel order">
            <button type="button" className="order-top" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : o.id)}>
              <span>
                <span className="h4 block">ORDER {o.name}</span>
                <span className="muted small">{dateFmt(o.processedAt)}</span>
              </span>
              <span className="order-right">
                <strong className="price">{formatPrice(o.total)}</strong>
                <span className="muted small">{isOpen ? "HIDE ▲" : "DETAILS ▼"}</span>
              </span>
            </button>
            <p className="order-status">
              <span className={`chip-status ${head.tone}`}>{head.text}</span>
              {o.financialStatus && <span className="chip-status alt">{pretty(o.financialStatus)}</span>}
              {eta && <span className="muted small">Arrives about {dateFmt(eta)}</span>}
            </p>

            {isOpen && (
              <div className="order-body">
                <ul className="order-items">
                  {o.items.map((i, n) => (
                    <li key={n}>
                      {i.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="photo" src={i.imageUrl} alt="" width={56} height={56} loading="lazy" />
                      )}
                      <span>
                        {i.quantity} × {i.name}
                      </span>
                    </li>
                  ))}
                </ul>

                {tracking.length > 0 && (
                  <div className="order-block">
                    <p className="label">TRACKING</p>
                    {tracking.map((t, n) => (
                      <p key={n} className="small">
                        {t.company ?? "Courier"} {t.number && <code>{t.number}</code>}{" "}
                        {t.url && (
                          <a href={t.url} target="_blank" rel="noopener noreferrer" className="text-link">
                            Track parcel →
                          </a>
                        )}
                      </p>
                    ))}
                  </div>
                )}

                {events.length > 0 && (
                  <div className="order-block">
                    <p className="label">DELIVERY UPDATES</p>
                    <ol className="timeline">
                      {events.map((e, n) => (
                        <li key={n}>
                          <strong>{SHIP_STATUS[e.status] ?? pretty(e.status)}</strong>
                          <span className="muted small"> {dateTimeFmt(e.happenedAt)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {raw === "loading" && <p className="muted small">Loading tracking...</p>}
                {raw === "error" && (
                  <p className="muted small">
                    Tracking details didn&apos;t load.{" "}
                    <button type="button" className="link-btn" onClick={() => loadDetail(o.id, true)}>
                      TRY AGAIN
                    </button>
                  </p>
                )}

                {det && det.shippingAddress.length > 0 && (
                  <div className="order-block">
                    <p className="label">SHIPPING TO</p>
                    <p className="small">{det.shippingAddress.join(", ")}</p>
                  </div>
                )}

                {(returns.length > 0 || refunds.length > 0) && (
                  <div className="order-block">
                    <p className="label">RETURNS &amp; REFUNDS</p>
                    {returns.map((r) => (
                      <p key={r.name} className="small">
                        Return {r.name}: <strong>{RETURN_STATUS[r.status] ?? pretty(r.status)}</strong>
                        {r.createdAt && <span className="muted"> · {dateFmt(r.createdAt)}</span>}
                        {r.declineNote && <span className="muted block">Note: {r.declineNote}</span>}
                      </p>
                    ))}
                    {refunds.map((r, n) => (
                      <p key={n} className="small">
                        Refunded <strong>{formatPrice(r.amount)}</strong>
                        {r.createdAt && <span className="muted"> · {dateFmt(r.createdAt)}</span>}
                      </p>
                    ))}
                  </div>
                )}

                {returning === o.id && (
                  <ReturnForm
                    order={o}
                    refundPolicyUrl={det?.refundPolicyUrl ?? null}
                    call={call}
                    onSent={() => loadDetail(o.id, true)}
                    onClose={() => setReturning(null)}
                  />
                )}

                <div className="order-actions">
                  <a href={o.statusPageUrl} className="btn btn-small">
                    FULL DETAILS
                  </a>
                  {!o.cancelledAt && o.fulfillmentStatus === "FULFILLED" && returning !== o.id && (
                    <button type="button" className="btn btn-small" onClick={() => setReturning(o.id)}>
                      RETURN / REFUND
                    </button>
                  )}
                  {mode === "shopify" && reorder.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      disabled={buying === o.id}
                      onClick={async () => {
                        setBuying(o.id);
                        try {
                          await addVariants(reorder);
                          router.push("/cart");
                        } catch {
                          setBuying(null);
                        }
                      }}
                    >
                      {buying === o.id ? "ADDING..." : "BUY AGAIN"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const RETURN_STATUS: Record<string, string> = {
  REQUESTED: "Requested, waiting for review",
  OPEN: "Approved, send it back",
  CLOSED: "Completed",
  DECLINED: "Declined",
  CANCELED: "Cancelled",
};

function ReturnForm({
  order,
  refundPolicyUrl,
  call,
  onSent,
  onClose,
}: {
  order: AccountOrder;
  refundPolicyUrl: string | null;
  call: Call;
  onSent: () => void;
  onClose: () => void;
}) {
  const [opts, setOpts] = useState<ReturnOptions | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<Record<string, { qty: number; reasonId: string }>>({});
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    call((ep, token) => fetchReturnOptions(ep, token, order.id))
      .then(setOpts)
      .catch((e) =>
      setError(errText(e, "Couldn't check this order.")),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  const lines = Object.entries(picked).filter(([, v]) => v.qty > 0);

  if (done)
    return (
      <div className="order-block notice-ok" role="status">
        <p className="h4">RETURN REQUESTED ✓</p>
        <p className="small">We&apos;ll review it and email you the next steps. You can see its status on this order.</p>
      </div>
    );

  return (
    <form
      className="order-block return-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!lines.length) return setError("Pick at least one item.");
        setSending(true);
        setError("");
        try {
          await call((ep, token) =>
            requestReturn(
              ep,
              token,
              order.id,
              lines.map(([id, v]) => ({ lineItemId: id, quantity: v.qty, reasonId: v.reasonId || undefined, note })),
            ),
          );
          setDone(true);
          onSent();
        } catch (err) {
          setError(errText(err, "Couldn't send the request."));
        } finally {
          setSending(false);
        }
      }}
    >
      <p className="label">REQUEST A RETURN</p>
      {!opts && !error && <p className="muted small">Checking what can be returned...</p>}
      {opts?.notAllowed && <p className="small">{opts.notAllowed}</p>}
      {opts?.items.map((it) => {
        const v = picked[it.lineItemId] ?? { qty: 0, reasonId: "" };
        const set = (p: Partial<typeof v>) => setPicked({ ...picked, [it.lineItemId]: { ...v, ...p } });
        return (
          <div key={it.lineItemId} className="return-line">
            <label className="field-row">
              <span>{it.name}</span>
              <select aria-label={`How many ${it.name} to return`} value={v.qty} onChange={(e) => set({ qty: Number(e.target.value) })}>
                {Array.from({ length: it.quantity + 1 }, (_, n) => (
                  <option key={n} value={n}>
                    {n === 0 ? "Keep" : `Return ${n}`}
                  </option>
                ))}
              </select>
            </label>
            {v.qty > 0 && it.reasons.length > 0 && (
              <select aria-label="Reason" value={v.reasonId} onChange={(e) => set({ reasonId: e.target.value })} required>
                <option value="">Why are you returning it?</option>
                {it.reasons.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      })}
      {opts && opts.items.length > 0 && (
        <>
          <textarea
            className="input"
            rows={3}
            maxLength={300}
            placeholder="Anything we should know? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="muted small">
            Refunds go back to your original payment or as store credit once we receive the item.
            {refundPolicyUrl && (
              <>
                {" "}
                <a href={refundPolicyUrl} className="text-link">
                  Refund policy
                </a>
              </>
            )}
          </p>
        </>
      )}
      {error && <p className="warn-text small">{error}</p>}
      <div className="order-actions">
        <button type="button" className="btn btn-small" onClick={onClose}>
          CANCEL
        </button>
        {opts && opts.items.length > 0 && (
          <button type="submit" className="btn btn-small btn-primary" disabled={sending || !lines.length}>
            {sending ? "SENDING..." : "SEND REQUEST"}
          </button>
        )}
      </div>
    </form>
  );
}

// ---------------- STORE CREDIT ----------------

function CreditTab({ credit }: { credit: StoreCredit | null }) {
  if (!credit) {
    return (
      <div className="panel center">
        <p className="h3">STORE CREDIT</p>
        <p className="muted">Store credit isn&apos;t available right now. Any credit you have is safe and can be used at checkout when signed in.</p>
        {lastCreditError && (
          <p className="muted small" style={{ wordBreak: "break-word" }}>
            Shopify said: {lastCreditError}
          </p>
        )}
        <Link href="/credit" className="btn btn-small">
          BUY CREDIT
        </Link>
      </div>
    );
  }
  return (
    <>
      <div className="panel credit-balance">
        <p className="label">YOUR STORE CREDIT</p>
        <p className="big-price">{formatPrice(credit.balance)}</p>
        <p className="muted small">
          Sign in before checkout and your credit appears as a payment option. It&apos;s held securely by Shopify.
        </p>
        <div className="order-actions">
          <Link href="/shop" className="btn btn-primary btn-small">
            SPEND IT
          </Link>
          <Link href="/credit" className="btn btn-small">
            TOP UP
          </Link>
        </div>
      </div>
      <h2 className="h2">CREDIT HISTORY</h2>
      {credit.transactions.length === 0 ? (
        <p className="muted">No credit activity yet.</p>
      ) : (
        <ul className="panel credit-log">
          {credit.transactions.map((t, n) => {
            const plus = t.kind === "credit" || t.kind === "refund";
            const label =
              t.kind === "expired"
                ? "Expired"
                : t.kind === "refund"
                  ? "Returned to your credit"
                  : (CREDIT_EVENT[t.event] ?? pretty(t.event));
            return (
              <li key={n}>
                <span>
                  <strong className="block">{label}</strong>
                  <span className="muted small">
                    {dateFmt(t.createdAt)}
                    {t.expiresAt && ` · expires ${dateFmt(t.expiresAt)}`}
                  </span>
                </span>
                <span className="credit-amt">
                  <strong className={plus ? "plus" : "minus"}>
                    {plus ? "+" : "−"}
                    {formatPrice(t.amount)}
                  </strong>
                  <span className="muted small block">Balance {formatPrice(t.balanceAfter)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ---------------- ADDRESSES ----------------

const EMPTY: AddressInput = {
  firstName: "",
  lastName: "",
  company: "",
  address1: "",
  address2: "",
  city: "",
  zoneCode: "NSW",
  zip: "",
  countryCode: "AU",
  phoneNumber: "",
};

function AddressesTab({ addresses, withToken }: { addresses: Address[]; withToken: WithToken }) {
  const [editing, setEditing] = useState<string | "new" | null>(addresses.length ? null : "new");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const act = async (id: string, fn: (ep: Endpoints, token: string) => Promise<unknown>) => {
    setBusy(id);
    setError("");
    try {
      await withToken(fn);
    } catch (e) {
      setError(errText(e, "Something went wrong."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <p className="muted small">
        Your default address is filled in for you at checkout when you&apos;re signed in.
      </p>
      {error && <p className="warn-text small">{error}</p>}
      <ul className="addresses">
        {addresses.map((a) =>
          editing === a.id ? (
            <li key={a.id}>
              <AddressForm
                initial={a}
                isDefault={a.isDefault}
                onCancel={() => setEditing(null)}
                onSave={async (input, def) => {
                  await withToken((ep, t) => updateAddress(ep, t, a.id, input, def && !a.isDefault ? true : null));
                  setEditing(null);
                }}
              />
            </li>
          ) : (
            <li key={a.id} className="panel address">
              {a.isDefault && <span className="chip-status ok">DEFAULT</span>}
              <p className="small">{a.formatted.join(", ")}</p>
              <div className="order-actions">
                <button type="button" className="btn btn-small" onClick={() => setEditing(a.id)}>
                  EDIT
                </button>
                {!a.isDefault && (
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={busy === a.id}
                    onClick={() => act(a.id, (ep, t) => updateAddress(ep, t, a.id, null, true))}
                  >
                    MAKE DEFAULT
                  </button>
                )}
                <button
                  type="button"
                  className="link-btn"
                  disabled={busy === a.id}
                  onClick={() => {
                    if (window.confirm("Delete this address?")) act(a.id, (ep, t) => deleteAddress(ep, t, a.id));
                  }}
                >
                  DELETE
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <AddressForm
          initial={EMPTY}
          isDefault={addresses.length === 0}
          onCancel={addresses.length ? () => setEditing(null) : undefined}
          onSave={async (input, def) => {
            await withToken((ep, t) => createAddress(ep, t, input, def || addresses.length === 0));
            setEditing(null);
          }}
        />
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          + ADD ADDRESS
        </button>
      )}
    </>
  );
}

function AddressForm({
  initial,
  isDefault,
  onSave,
  onCancel,
}: {
  initial: AddressInput;
  isDefault: boolean;
  onSave: (a: AddressInput, makeDefault: boolean) => Promise<void>;
  onCancel?: () => void;
}) {
  const [a, setA] = useState<AddressInput>({
    ...EMPTY,
    ...initial,
    zoneCode: initial.zoneCode || "NSW",
    phoneNumber: initial.phoneNumber.replace(/^\+61/, "0"),
  });
  const [def, setDef] = useState(isDefault);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const f = (k: keyof AddressInput) => ({
    value: a[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setA({ ...a, [k]: e.target.value }),
  });

  return (
    <form
      className="panel address-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
          await onSave(a, def);
        } catch (err) {
          setError(errText(err, "Couldn't save the address."));
          setSaving(false);
        }
      }}
    >
      <p className="label">{initial.address1 ? "EDIT ADDRESS" : "NEW ADDRESS"}</p>
      <div className="grid-2">
        <label className="field">
          <span>First name</span>
          <input className="input" autoComplete="given-name" required {...f("firstName")} />
        </label>
        <label className="field">
          <span>Last name</span>
          <input className="input" autoComplete="family-name" required {...f("lastName")} />
        </label>
      </div>
      <label className="field">
        <span>Street address</span>
        <input className="input" autoComplete="address-line1" required {...f("address1")} />
      </label>
      <label className="field">
        <span>Apartment, unit (optional)</span>
        <input className="input" autoComplete="address-line2" {...f("address2")} />
      </label>
      <label className="field">
        <span>Suburb</span>
        <input className="input" autoComplete="address-level2" required {...f("city")} />
      </label>
      <div className="grid-2">
        <label className="field">
          <span>State</span>
          <select className="input" autoComplete="address-level1" {...f("zoneCode")}>
            {AU_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Postcode</span>
          <input
            className="input"
            autoComplete="postal-code"
            inputMode="numeric"
            pattern="\d{4}"
            title="4-digit postcode"
            required
            {...f("zip")}
          />
        </label>
      </div>
      <label className="field">
        <span>Phone (optional, for delivery)</span>
        <input className="input" type="tel" autoComplete="tel" placeholder="04xx xxx xxx" {...f("phoneNumber")} />
      </label>
      {!isDefault && (
        <label className="check">
          <input type="checkbox" checked={def} onChange={(e) => setDef(e.target.checked)} /> Use as my default address
        </label>
      )}
      {error && <p className="warn-text small">{error}</p>}
      <div className="order-actions">
        {onCancel && (
          <button type="button" className="btn btn-small" onClick={onCancel}>
            CANCEL
          </button>
        )}
        <button type="submit" className="btn btn-small btn-primary" disabled={saving}>
          {saving ? "SAVING..." : "SAVE ADDRESS"}
        </button>
      </div>
    </form>
  );
}

// ---------------- PROFILE ----------------

function ProfileTab({ data, withToken }: { data: AccountData; withToken: WithToken }) {
  const [first, setFirst] = useState(data.firstName ?? "");
  const [last, setLast] = useState(data.lastName ?? "");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const subscribed = data.emailMarketing === "SUBSCRIBED" || data.emailMarketing === "PENDING";

  const run = async (fn: (ep: Endpoints, t: string) => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      await withToken(fn);
      setMsg(ok);
    } catch (e) {
      setError(errText(e, "Couldn't save."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <form
        className="panel address-form"
        onSubmit={(e) => {
          e.preventDefault();
          run((ep, t) => updateName(ep, t, first.trim(), last.trim()), "Saved ✓");
        }}
      >
        <p className="label">YOUR NAME</p>
        <div className="grid-2">
          <label className="field">
            <span>First name</span>
            <input className="input" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} />
          </label>
          <label className="field">
            <span>Last name</span>
            <input className="input" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} />
          </label>
        </div>
        <p className="muted small">Email: {data.email} (this is how you sign in)</p>
        <button type="submit" className="btn btn-small btn-primary" disabled={busy}>
          SAVE
        </button>
      </form>

      <div className="panel address-form">
        <p className="label">NEWS &amp; DEALS</p>
        <p className="small">
          {subscribed ? "You get our emails about new squishies and deals." : "Get emails about new squishies and deals."}
        </p>
        <button
          type="button"
          className={`btn btn-small${subscribed ? "" : " btn-primary"}`}
          disabled={busy}
          onClick={() =>
            run((ep, t) => setNewsletter(ep, t, !subscribed), subscribed ? "Unsubscribed" : "Subscribed ✓")
          }
        >
          {subscribed ? "UNSUBSCRIBE" : "SUBSCRIBE"}
        </button>
      </div>
      {msg && (
        <p className="ok-text small" role="status">
          {msg}
        </p>
      )}
      {error && <p className="warn-text small">{error}</p>}
    </>
  );
}

export function AccountCallback({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep, err } = useEndpoints(endpoints);
  const [error, setError] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (!ep || started.current) return;
    started.current = true; // never send the same one-time code twice
    finishLogin(ep, new URLSearchParams(window.location.search))
      .then((next) => window.location.replace(next))
      .catch((e) => setError(e instanceof Error ? e.message : "Sign-in failed."));
  }, [ep]);
  if (error || err)
    return (
      <div className="panel center">
        <p className="h3">SIGN-IN DIDN&apos;T WORK</p>
        <p className="warn-text small" style={{ wordBreak: "break-word" }}>
          {error || err}
        </p>
        <Link href="/account" className="btn btn-primary">
          TRY AGAIN
        </Link>
      </div>
    );
  return <p className="muted">Signing you in...</p>;
}
