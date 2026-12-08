const storefront = /^\/(?:$|(?:cart|checkout|collections|products|search|sites|san-pham-yeu-thich)(?:\/|$))/;

export function shoppingReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n]/.test(value)) return;
  const base = "https://store.invalid";
  const url = new URL(value, base);
  if (url.origin === base && storefront.test(url.pathname)) return url.pathname + url.search;
}

export function shoppingLoginUrl(path: string) {
  const next = shoppingReturnPath(path);
  return next ? `/account/login?next=${encodeURIComponent(next)}` : "/account/login";
}
