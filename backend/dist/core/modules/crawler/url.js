export function normalizeUrl(input) {
    const url = new URL(input);
    url.hash = "";
    url.search = "";
    return url.toString();
}
export function isSameOrigin(base, target) {
    return base.origin === target.origin;
}
export function getRootDomain(url) {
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
export function isSameRootDomain(base, target) {
    // Must have same protocol
    if (base.protocol !== target.protocol)
        return false;
    const baseRoot = getRootDomain(base);
    const targetRoot = getRootDomain(target);
    return baseRoot === targetRoot;
}
export function isSubdomain(base, target) {
    if (!isSameRootDomain(base, target))
        return false;
    return base.hostname !== target.hostname;
}
export function isHtmlUrl(url) {
    return !url.pathname.match(/\.(jpg|png|css|js|pdf|svg|ico)$/i);
}
