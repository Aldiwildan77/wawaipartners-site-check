/**
 * Smoke test — quick sanity check for all active endpoints
 *
 * What it validates:
 *   - POST /api/scan returns 201 (accepted) or 503 (queue full) with correct shape
 *   - GET  /api/scan/:id/status returns 200 with expected shape
 *   - All responses arrive within tight latency bounds
 *
 * Intended use: run in CI before deploying or before heavier tests.
 *
 * Run:
 *   k6 run load-test/smoke.test.js
 *   k6 run --env BASE_URL=https://sitecheck.wawaipartners.com load-test/smoke.test.js
 */

import { check, sleep } from 'k6';
import http from 'k6/http';

import { BASE_URL, JSON_HEADERS, TEST_URLS, testEmail } from './config.js';

// ── Scenario config ────────────────────────────────────────────────────────────

export const options = {
  scenarios: {
    smoke: {
      executor: 'constant-vus',
      vus: 1,
      duration: '30s',
    },
  },
  thresholds: {
    // Every single check must pass — zero tolerance in a smoke test
    checks:            ['rate==1'],
    http_req_duration: ['p(95)<200', 'p(99)<400'],
    http_req_failed:   ['rate==0'],
  },
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'avg', 'min', 'max'],
};

// ── VU loop ────────────────────────────────────────────────────────────────────

export default function () {
  // ── Step 1: Submit scan ───────────────────────────────────────────────────

  const submitRes = http.post(
    `${BASE_URL}/api/scan`,
    JSON.stringify({
      url:    TEST_URLS[0],
      checks: ['page_counter'],
      email:  testEmail(__VU, __ITER),
    }),
    {
      headers:          JSON_HEADERS,
      // 503 queue-full is a correct, handled response — not a failure
      responseCallback: http.expectedStatuses(201, 503),
    },
  );

  const body = JSON.parse(submitRes.body);

  if (submitRes.status === 503) {
    check(submitRes, {
      'submit 503: error is queue_full':          () => body.error === 'queue_full',
      'submit 503: retryAfter is a number':       () => typeof body.retryAfter === 'number',
    });
    sleep(1);
    return;
  }

  check(submitRes, {
    'submit: HTTP 201':   (r) => r.status === 201,
    'submit: has scanId': () => typeof body.scanId === 'string',
  });

  if (submitRes.status !== 201) return;

  // ── Step 2: Poll status once ──────────────────────────────────────────────

  const statusRes = http.get(`${BASE_URL}/api/scan/${body.scanId}/status`);
  const statusBody = JSON.parse(statusRes.body);

  check(statusRes, {
    'status: HTTP 200':              (r) => r.status === 200,
    'status: has status field':      () => typeof statusBody.status === 'string',
    'status: status is valid value': () => ['pending', 'running', 'completed', 'failed', 'cancelled'].includes(statusBody.status),
  });

  sleep(1);
}
