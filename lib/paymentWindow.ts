// Opens Shopify's payment in a separate tab, so the shop's own tab can stay on /payment
// and follow the status. Browsers only allow new tabs straight from a tap, so the tab is
// opened (blank) immediately and pointed at Shopify once the checkout link is ready.

let payWin: Window | null = null;

const BLANK = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Opening secure payment…</title>
<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff7ef;color:#2b0a45;font:600 18px system-ui,sans-serif;text-align:center;padding:24px">
<div><div style="font-size:40px">🔒</div><p>Opening secure payment…</p><p style="font-weight:400;color:#6e5a85;font-size:15px">Payment is handled by Shopify.</p></div>`;

/** Call synchronously inside the tap handler. Returns null if the browser blocked the tab. */
export function openPaymentTab(): Window | null {
  try {
    const w = window.open("", "funhub-payment");
    if (!w) return null;
    try {
      w.document.open();
      w.document.write(BLANK);
      w.document.close();
    } catch {
      /* tab already showing Shopify from an earlier try: fine, we'll re-point it */
    }
    payWin = w;
    return w;
  } catch {
    return null;
  }
}

export function sendTabTo(w: Window, url: string) {
  w.location.href = url;
  try {
    w.focus();
  } catch {}
}

export function closeTab(w: Window | null) {
  try {
    w?.close();
  } catch {}
}

/** The payment tab opened from this page, if it's still around (lost after a refresh). */
export function paymentTab(): Window | null {
  return payWin;
}
