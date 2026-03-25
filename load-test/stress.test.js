/**
 * Stress test — POST /api/scan
 *
 * What it validates:
 *   - System behavior as load climbs well beyond normal capacity
 *   - Breaking point: at what VU count do errors/latency spike?
 *   - Recovery: does the server stabilize after peak stress?
 *   - Queue-full (503) and rate-limit (429) stay graceful under extreme pressure
 *
 * Run:
 *   k6 run load-test/stress.test.js
 *   k6 run --env BASE_URL=https://sitecheck.wawaipartners.com load-test/stress.test.js
 */

import { check } from 'k6';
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

// ── Scenario config ────────────────────────────────────────────────────────────

export const options = {
  scenarios: {
    stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 10  },  // baseline
        { duration: '20s', target: 30  },  // 3× normal
        { duration: '20s', target: 60  },  // 6× normal
        { duration: '20s', target: 100 },  // 10× normal — stress zone
        { duration: '20s', target: 150 },  // push beyond expected capacity
        { duration: '30s', target: 150 },  // sustain peak stress
        { duration: '30s', target: 10  },  // recovery ramp-down
        { duration: '20s', target: 0   },  // cooldown
      ],
    },
  },
  thresholds: {
    // Hard requirement: no unexpected 5xx at any stress level
    scans_server_error:      ['count==0'],
    // All responses must be one of 201 / 429 / 503
    graceful_rejection_rate: ['rate>0.90'],
    // Latency is expected to degrade under stress — allow wider bounds
    http_req_duration:       ['p(50)<500', 'p(95)<2000', 'p(99)<4000'],
    http_req_failed:         ['rate<0.10'],
  },
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'avg', 'min', 'max'],
};

// ── VU loop ────────────────────────────────────────────────────────────────────

export default function () {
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

  check(res, {
    'no server error':                 (r) => r.status !== 500,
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
      '503 has retryAfter':  () => typeof body.retryAfter === 'number',
    });

  } else if (res.status === 429) {
    rateLimited.add(1);

  } else {
    serverErrors.add(1);
    console.error(`[VU ${__VU} iter ${__ITER}] unexpected HTTP ${res.status}: ${res.body}`);
  }
}
