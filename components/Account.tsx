"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import {
  accountsEnabled,
  discoverEndpoints,
  fetchAccount,
  finishLogin,
  getAccessToken,
  signOut,
  startLogin,
  type AccountData,
  type Endpoints,
} from "@/lib/customerAccount";
import { formatPrice } from "@/lib/products";

/** Endpoints are looked up at build time; if that wasn't possible, look them up now. */
function useEndpoints(initial: Endpoints | null) {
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

export function AccountView({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep, err } = useEndpoints(endpoints);
  const { addVariants, mode } = useCart();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "signed-out" | "ready" | "error">("loading");
  const [data, setData] = useState<AccountData | null>(null);
  const [message, setMessage] = useState("");
  const [buying, setBuying] = useState<string | null>(null);

  useEffect(() => {
    if (!accountsEnabled || !ep) return;
    let alive = true;
    (async () => {
      try {
        const token = await getAccessToken(ep);
        if (!token) return alive && setState("signed-out");
        const d = await fetchAccount(ep, token);
        if (alive) {
          setData(d);
          setState("ready");
        }
      } catch (e) {
        if (!alive) return;
        setMessage(e instanceof Error ? e.message : "Couldn't load your account.");
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [ep]);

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
          created automatically. Track deliveries, see past orders and buy again in one tap.
        </p>
        {state === "error" && message && <p className="warn-text small">{message}</p>}
        <button type="button" className="btn btn-primary" onClick={() => startLogin(ep)}>
          CONTINUE WITH EMAIL
        </button>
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
        </div>
        <button type="button" className="link-btn" onClick={() => signOut(ep)}>
          SIGN OUT
        </button>
      </div>

      <h2 className="h2">YOUR ORDERS</h2>
      {d.orders.length === 0 ? (
        <div className="panel center">
          <p className="h3">NO ORDERS YET</p>
          <p className="muted">Your squishies will show up here after your first order.</p>
          <Link href="/shop" className="btn btn-primary">
            START SHOPPING
          </Link>
        </div>
      ) : (
        <ul className="orders">
          {d.orders.map((o) => {
            const reorder = o.items.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId!, qty: i.quantity }));
            return (
              <li key={o.id} className="panel order">
                <div className="order-top">
                  <div>
                    <p className="h4">ORDER {o.name}</p>
                    <p className="muted small">{dateFmt(o.processedAt)}</p>
                  </div>
                  <strong className="price">{formatPrice(o.total)}</strong>
                </div>
                <p className="order-status">
                  <span className="chip-status">{pretty(o.fulfillmentStatus)}</span>
                  {o.financialStatus && <span className="chip-status alt">{pretty(o.financialStatus)}</span>}
                </p>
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
                <div className="order-actions">
                  <a href={o.statusPageUrl} className="btn btn-small">
                    TRACK ORDER
                  </a>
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function AccountCallback({ endpoints }: { endpoints: Endpoints | null }) {
  const { ep, err } = useEndpoints(endpoints);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ep) return;
    finishLogin(ep, new URLSearchParams(window.location.search))
      .then((next) => window.location.replace(next))
      .catch((e) => setError(e instanceof Error ? e.message : "Sign-in failed."));
  }, [ep]);
  if (error || err)
    return (
      <div className="panel center">
        <p className="h3">SIGN-IN DIDN&apos;T WORK</p>
        <p className="warn-text small">{error || err}</p>
        <Link href="/account" className="btn btn-primary">
          TRY AGAIN
        </Link>
      </div>
    );
  return <p className="muted">Signing you in...</p>;
}
