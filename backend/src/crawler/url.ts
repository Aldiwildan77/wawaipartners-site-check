export function normalizeUrl(input: string): string {
  const url = new URL(input);
  url.hash = "";
  url.search = "";
  return url.toString();
}

export function isSameOrigin(base: URL, target: URL): boolean {
  return base.origin === target.origin;
}

export function isHtmlUrl(url: URL): boolean {
  return !url.pathname.match(/\.(jpg|png|css|js|pdf|svg|ico)$/i);
}
