const ADMIN_DOMAIN = import.meta.env.VITE_ADMIN_DOMAIN as string | undefined;
export const PUBLIC_DOMAIN = import.meta.env.VITE_PUBLIC_DOMAIN as
  | string
  | undefined;

/** True only when running on the configured admin domain. localhost → false. */
export function isAdminDomain(): boolean {
  if (!ADMIN_DOMAIN) return false; // env not set → public/dev mode
  return window.location.hostname === ADMIN_DOMAIN;
}

/**
 * Always returns an /admin-prefixed path same on every domain.
 *   adminPath('/login') → '/admin/login'
 *   adminPath('/')      → '/admin'
 */
export function adminPath(rel: string): string {
  return rel === '/' ? '/admin' : `/admin${rel}`;
}
