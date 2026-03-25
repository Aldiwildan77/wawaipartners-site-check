/**
 * Shared configuration for all k6 load tests.
 * Override via environment variables:
 *   BASE_URL         - API base URL (default: http://localhost:3000)
 *   MAX_QUEUE_LENGTH - Match your server's MAX_QUEUE_LENGTH env var (default: 20)
 */

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const MAX_QUEUE_LENGTH = parseInt(__ENV.MAX_QUEUE_LENGTH || '20', 10);

// URLs used as scan targets — lightweight, publicly accessible pages
export const TEST_URLS = [
  'https://aldiwildan.me',
  'https://somiacx.com/',
  // 'https://jsonplaceholder.typicode.com',
];

// Common request headers
export const JSON_HEADERS = { 'Content-Type': 'application/json' };

/**
 * Generate a unique test email so each VU doesn't hit the per-email rate limit.
 */
export function testEmail(vu, iter) {
  return `loadtest+${vu}_${iter}_${Date.now()}@test.example.com`;
}

/**
 * Pick a random element from an array.
 */
export function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Submit a single scan and return { status, scanId } or null on unexpected error.
 */
export function submitScan(http, url, email, checks = ['page_counter']) {
  const res = http.post(
    `${BASE_URL}/api/scan`,
    JSON.stringify({ url, checks, email }),
    { headers: JSON_HEADERS },
  );
  return res;
}
