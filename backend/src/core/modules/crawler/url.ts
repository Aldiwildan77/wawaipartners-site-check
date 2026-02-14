export function normalizeUrl(input: string): string {
  const url = new URL(input);
  url.hash = "";
  url.search = "";
  return url.toString();
}

export function isSameOrigin(base: URL, target: URL): boolean {
  return base.origin === target.origin;
}

export function getRootDomain(url: URL): string {
  const hostname = url.hostname;
  const parts = hostname.split(".");

  // Handle special TLDs like .co.uk, .com.au, etc.
  if (parts.length >= 3 && parts[parts.length - 2].length <= 3) {
    // Likely a TLD like .co.uk, .com.au
    return parts.slice(-3).join(".");
  }

  // Standard TLD like .com, .org
  return parts.slice(-2).join(".");
}

export function isSameRootDomain(base: URL, target: URL): boolean {
  // Must have same protocol
  if (base.protocol !== target.protocol) return false;

  const baseRoot = getRootDomain(base);
  const targetRoot = getRootDomain(target);

  return baseRoot === targetRoot;
}

export function isSubdomain(base: URL, target: URL): boolean {
  if (!isSameRootDomain(base, target)) return false;
  return base.hostname !== target.hostname;
}

export function isHtmlUrl(url: URL): boolean {
  return !url.pathname.match(/\.(jpg|png|css|js|pdf|svg|ico)$/i);
}
