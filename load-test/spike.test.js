/**
 * Spike test — POST /api/scan
 *
 * What it validates:
 *   - Server survives a sudden traffic spike without 5xx errors
 *   - Queue-full (503) and rate-limit (429) are returned gracefully under extreme concurrency
 *   - Submission latency stays within acceptable bounds at peak
 *   - No partial or corrupt responses during the spike
 *
 * Run:
 *   k6 run load-test/spike.test.js
 *   k6 run --env BASE_URL=https://sitecheck.wawaipartners.com load-test/spike.test.js
 */

import { check } from 'k6';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';

import { BASE_URL, JSON_HEADERS, pickRandom, TEST_URLS, testEmail } from './config.js';

// ── Custom metrics ─────────────────────────────────────────────────────────────

const accepted = new Counter('scans_accepted');        // 201
const queueFull = new Counter('scans_queue_full');       // 503
const rateLimited = new Counter('scans_rate_limited');     // 429
const serverErrors = new Counter('scans_server_error');     // 5xx (not 503)
const gracefulRate = new Rate('graceful_rejection_rate');   // 201 | 503 | 429 vs unexpected
const submitLatency = new Trend('scan_submit_latency', true);

// ── Scenario config ────────────────────────────────────────────────────────────

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '5s', target: 2 }, // baseline — confirm endpoint is healthy
        { duration: '3s', target: 1_000_000 }, // spike: jump to 1 million concurrent submitters
        { duration: '4s', target: 80 }, // sustain peak load
        { duration: '5s', target: 2 }, // ramp down to baseline
        { duration: '3s', target: 0 }, // cooldown
      ],
    },
  },
  thresholds: {
    // No hard 5xx at any point during the spike
    scans_server_error: ['count==0'],
    // Spike will produce 503/429 — but every response must be one of 201/429/503
    graceful_rejection_rate: ['rate>0.95'],
    // Latency thresholds: spike will be slower, so we allow more headroom
    http_req_duration: ['p(50)<300', 'p(95)<1000', 'p(99)<2000'],
    // 503/429 are marked as expectedStatuses above, so only true unexpected errors count here
    http_req_failed: ['rate==0'],
  },
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'avg', 'min', 'max'],
  ext: {
    dashboard: {
      period: '500ms', // refresh every 500 ms
    },
  },
};

// ── VU loop ────────────────────────────────────────────────────────────────────

export default function () {
  const res = http.post(
    `${BASE_URL}/api/scan`,
    JSON.stringify({
      url: pickRandom(TEST_URLS),
      checks: ['page_counter'],
      email: testEmail(__VU, __ITER),
    }),
    {
      headers: JSON_HEADERS,
      // Mark 503 and 429 as expected so they don't inflate http_req_failed
      responseCallback: http.expectedStatuses(201, 429, 503),
    },
  );

  submitLatency.add(res.timings.duration);

  const isGraceful = [201, 429, 503].includes(res.status);

  check(res, {
    'no server error': (r) => r.status !== 500 && r.status < 500 || r.status === 503,
    'accepted or gracefully rejected': () => isGraceful,
  });

  gracefulRate.add(isGraceful ? 1 : 0);

  if (res.status === 201) {
    accepted.add(1);
    const body = JSON.parse(res.body);
    check(res, { '201 has scanId': () => typeof body.scanId === 'string' });

  } else if (res.status === 503) {
    queueFull.add(1);
    const body = JSON.parse(res.body);
    check(res, {
      '503 has error field': () => body.error === 'queue_full',
      '503 has retryAfter': () => typeof body.retryAfter === 'number',
    });

  } else if (res.status === 429) {
    rateLimited.add(1);

  } else {
    serverErrors.add(1);
    console.error(`[VU ${__VU} iter ${__ITER}] unexpected HTTP ${res.status}: ${res.body}`);
  }
}
