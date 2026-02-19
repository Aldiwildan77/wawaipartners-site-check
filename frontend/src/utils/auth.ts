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
 * Start automatic token refresh.
 * Refreshes immediately on mount (catches sessions close to expiry after page reload),
 * then every 30 minutes to keep the 24-hour session alive.
 */
export function startTokenRefresh(): () => void {
  const REFRESH_INTERVAL = 30 * 60 * 1000; // 30 minutes

  const refresh = async () => {
    const ok = await refreshAdminToken();
    if (!ok) {
      clearInterval(intervalId);
      window.location.href = '/admin/login';
    }
  };

  // Refresh immediately on mount so a near-expiry session is extended right away
  refresh();

  const intervalId = setInterval(refresh, REFRESH_INTERVAL);

  return () => clearInterval(intervalId);
}
