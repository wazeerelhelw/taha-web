import type { CartItem } from "./store";

const ATTEMPT_KEY = "abutaha-checkout-attempt-v1";
type Attempt = { key: string; cart: string };
let memory: Attempt | null = null;

function read(): Attempt | null {
  try {
    const raw = sessionStorage.getItem(ATTEMPT_KEY);
    return raw ? (JSON.parse(raw) as Attempt) : null;
  } catch {
    return memory;
  }
}

/**
 * One idempotency key per cart. It survives a failed send and a page reload, so retrying
 * after a dropped connection returns the first order instead of creating a second one.
 */
export function checkoutKey(cart: Pick<CartItem, "productId" | "sizeId" | "weightId" | "addonIds" | "qty">[]): string {
  const signature = JSON.stringify(cart.map((c) => [c.productId, c.sizeId, c.weightId, c.addonIds ?? [], c.qty]));
  const current = read();
  if (current?.cart === signature) return current.key;
  const next = { key: crypto.randomUUID(), cart: signature };
  memory = next;
  try {
    sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: the in-memory copy still covers retries */
  }
  return next.key;
}

export function clearCheckoutKey() {
  memory = null;
  try {
    sessionStorage.removeItem(ATTEMPT_KEY);
  } catch {
    /* ignore */
  }
}
