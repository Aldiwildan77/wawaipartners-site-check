import { adminPath } from '../config/domains';

/**
 * Refresh the admin session cookie.
 * Returns true if the server confirmed the session is still valid, false otherwise.
 */
export async function refreshAdminToken(): Promise<boolean> {
  try {
    const response = await fetch('/api/admin/refresh', {
      method: 'POST',
      credentials: 'include',
    });
    return response.ok;
  } catch (err) {
    console.error('Failed to refresh token:', err);
    return false;
  }
}

/**
 * Start automatic token refresh interval (no immediate check).
 * AdminLayout performs the initial check before rendering the dashboard.
 * Refreshes every 45 minutes to keep the 1-hour access token alive.
 * The 7-day refresh token is rotated on every call.
 */
export function startTokenRefresh(): () => void {
  const REFRESH_INTERVAL = 45 * 60 * 1000; // 45 minutes

  const intervalId = setInterval(async () => {
    const ok = await refreshAdminToken();
    if (!ok) {
      clearInterval(intervalId);
      window.location.href = adminPath('/login');
    }
  }, REFRESH_INTERVAL);

  return () => clearInterval(intervalId);
}
