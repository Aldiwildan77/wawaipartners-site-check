/**
 * Load test — three concurrent scenarios
 *
 *  submit_only      — POST /api/scan (fire-and-forget, high throughput)
 *  submit_and_poll  — POST /api/scan → poll GET /api/scan/:id/status until terminal
 *  poll_contention  — many VUs hammering GET /api/scan/:id/status for the same scan
 *                     (validates O(1) concurrent reads on the status endpoint)
 *
 * What it validates:
 *   - Server handles sustained concurrent load without errors
 *   - Latency stays within acceptable bounds at steady state
 *   - Queue-full (503) and rate-limit (429) are returned gracefully
 *   - Status endpoint stays fast under concurrent readers on the same scan
 *
 * Run:
 *   k6 run load-test/load.test.js
 *   k6 run --env BASE_URL=https://sitecheck.wawaipartners.com load-test/load.test.js
 */

import { check, sleep } from 'k6';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';

import { BASE_URL, JSON_HEADERS, pickRandom, TEST_URLS, testEmail } from './config.js';

// ── Custom metrics ─────────────────────────────────────────────────────────────

const accepted      = new Counter('scans_accepted');
const queueFull     = new Counter('scans_queue_full');
const rateLimited   = new Counter('scans_rate_limited');
const serverErrors  = new Counter('scans_server_error');
const gracefulRate  = new Rate('graceful_rejection_rate');
const submitLatency = new Trend('scan_submit_latency', true);
const pollLatency   = new Trend('scan_poll_latency', true);
const pollRounds    = new Trend('poll_rounds_per_scan', true);

// ── Setup — submit one shared scan for poll_contention ─────────────────────────

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/scan`,
    JSON.stringify({ url: TEST_URLS[0], checks: ['page_counter'], email: 'pollcontention@test.example.com' }),
    { headers: JSON_HEADERS },
  );

  if (res.status === 201) {
    const { scanId } = JSON.parse(res.body);
    console.log(`setup: shared scan created — ${scanId}`);
    return { sharedScanId: scanId };
  }

  console.warn(`setup: scan submission returned ${res.status} — poll_contention scenario will be skipped`);
  return { sharedScanId: null };
}

// ── Scenario config ────────────────────────────────────────────────────────────

export const options = {
  scenarios: {
    // High-throughput submit only — measures raw submission capacity
    submit_only: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 8 },
        { duration: '60s', target: 8 },
        { duration: '15s', target: 0 },
      ],
      exec: 'submitOnly',
    },
    // Realistic user journey — submit then poll until done
    submit_and_poll: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 3 },
        { duration: '60s', target: 3 },
        { duration: '15s', target: 0 },
      ],
      exec: 'submitAndPoll',
    },
    // Many VUs reading the same scan ID — validates O(1) concurrent reads
    poll_contention: {
      executor: 'ramping-vus',
      startVUs: 0,
      startTime: '5s',  // give setup scan a moment to be enqueued
      stages: [
        { duration: '15s', target: 20 },
        { duration: '60s', target: 20 },
        { duration: '10s', target: 0  },
      ],
      exec: 'pollContention',
    },
  },
  thresholds: {
    scans_server_error:      ['count==0'],
    graceful_rejection_rate: ['rate>0.95'],
    http_req_duration:       ['p(50)<200', 'p(95)<500', 'p(99)<1000'],
    http_req_failed:         ['rate<0.05'],
  },
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'avg', 'min', 'max'],
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function doSubmit() {
  const res = http.post(
    `${BASE_URL}/api/scan`,
    JSON.stringify({
      url:    pickRandom(TEST_URLS),
      checks: ['page_counter'],
      email:  testEmail(__VU, __ITER),
    }),
    {
      headers:          JSON_HEADERS,
      responseCallback: http.expectedStatuses(201, 429, 503),
    },
  );

  submitLatency.add(res.timings.duration);

  const isGraceful = [201, 429, 503].includes(res.status);
  gracefulRate.add(isGraceful ? 1 : 0);

  check(res, {
    'no server error':                 (r) => r.status !== 500,
    'accepted or gracefully rejected': () => isGraceful,
  });

  if (res.status === 201) {
    accepted.add(1);
    const body = JSON.parse(res.body);
    check(res, { '201 has scanId': () => typeof body.scanId === 'string' });
    return body.scanId;

  } else if (res.status === 503) {
    queueFull.add(1);
    const body = JSON.parse(res.body);
    check(res, {
      '503 has error field': () => body.error === 'queue_full',
      '503 has retryAfter':  () => typeof body.retryAfter === 'number',
    });

  } else if (res.status === 429) {
    rateLimited.add(1);

  } else {
    serverErrors.add(1);
    console.error(`[VU ${__VU} iter ${__ITER}] unexpected HTTP ${res.status}: ${res.body}`);
  }

  return null;
}

// ── Scenario: submit only ─────────────────────────────────────────────────────

export function submitOnly(_data) {
  doSubmit();
}

// ── Scenario: submit then poll ────────────────────────────────────────────────

const MAX_POLL_ROUNDS = 10;
const POLL_INTERVAL_S = 2;

export function submitAndPoll(_data) {
  const scanId = doSubmit();
  if (!scanId) return;

  let rounds = 0;

  for (let i = 0; i < MAX_POLL_ROUNDS; i++) {
    sleep(POLL_INTERVAL_S);
    rounds++;

    const statusRes = http.get(`${BASE_URL}/api/scan/${scanId}/status`);
    pollLatency.add(statusRes.timings.duration);

    check(statusRes, { 'poll HTTP 200': (r) => r.status === 200 });
    if (statusRes.status !== 200) break;

    const body = JSON.parse(statusRes.body);
    if (body.status === 'completed' || body.status === 'failed' || body.status === 'cancelled') break;
  }

  pollRounds.add(rounds);
}

// ── Scenario: poll contention ─────────────────────────────────────────────────

export function pollContention(data) {
  if (!data || !data.sharedScanId) return;

  const res = http.get(`${BASE_URL}/api/scan/${data.sharedScanId}/status`);
  pollLatency.add(res.timings.duration);

  check(res, { 'contention poll HTTP 200': (r) => r.status === 200 });

  sleep(0.2);  // minimal pause — maximize concurrent read pressure
}
