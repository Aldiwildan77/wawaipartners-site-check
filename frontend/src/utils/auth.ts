/**
 * Refresh the admin session token
 * Returns the new token if successful, null otherwise
 */
export async function refreshAdminToken(): Promise<string | null> {
  const token = localStorage.getItem('adminToken');
  if (!token) {
    return null;
  }

  try {
    const response = await fetch('/api/admin/refresh', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const newToken = data.token;

    // Update token in localStorage
    localStorage.setItem('adminToken', newToken);

    return newToken;
  } catch (err) {
    console.error('Failed to refresh token:', err);
    return null;
  }
}

/**
 * Start automatic token refresh
 * Refreshes the token every hour to keep the session alive
 */
export function startTokenRefresh(): () => void {
  // Refresh every hour (24 hour expiry, so refresh well before expiration)
  const REFRESH_INTERVAL = 60 * 60 * 1000; // 1 hour

  const intervalId = setInterval(async () => {
    const newToken = await refreshAdminToken();
    if (!newToken) {
      // If refresh fails, stop the interval and redirect to login
      clearInterval(intervalId);
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login';
    }
  }, REFRESH_INTERVAL);

  // Return cleanup function
  return () => clearInterval(intervalId);
}
