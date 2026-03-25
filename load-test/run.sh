#!/usr/bin/env bash
# Convenience runner for the sitecheck k6 load tests.
# Usage:
#   ./load-test/run.sh [test] [--env KEY=VALUE ...]
#
# Examples:
#   ./load-test/run.sh load
#   ./load-test/run.sh spike
#   ./load-test/run.sh load --env BASE_URL=https://sitecheck.wawaipartners.com
#
# Prerequisites: k6 installed (https://k6.io/docs/get-started/installation/)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_URL="${BASE_URL:-http://localhost:8001}"
MAX_QUEUE_LENGTH="${MAX_QUEUE_LENGTH:-20}"

TEST="${1:-}"
shift || true  # remaining args forwarded to k6

K6_COMMON_FLAGS=(
  --env "BASE_URL=${BASE_URL}"
  --env "MAX_QUEUE_LENGTH=${MAX_QUEUE_LENGTH}"
  "$@"
)

case "$TEST" in
  smoke)
    k6 run "${K6_COMMON_FLAGS[@]}" "${SCRIPT_DIR}/smoke.test.js"
    ;;
  load)
    k6 run "${K6_COMMON_FLAGS[@]}" "${SCRIPT_DIR}/load.test.js"
    ;;
  stress)
    k6 run "${K6_COMMON_FLAGS[@]}" "${SCRIPT_DIR}/stress.test.js"
    ;;
  spike)
    k6 run "${K6_COMMON_FLAGS[@]}" --out web-dashboard "${SCRIPT_DIR}/spike.test.js"
    ;;
  "")
    echo "Usage: $0 [smoke|load|stress|spike] [k6 flags...]"
    echo ""
    echo "Tests:"
    echo "  smoke  — 1 VU, 30 s sanity check; use as CI deploy gate"
    echo "  load   — 3 scenarios (submit, submit+poll, poll contention) at steady 10 VUs"
    echo "  stress — progressive overload: climbs to 150 VUs to find the breaking point"
    echo "  spike  — sudden traffic spike: jump to extreme concurrency then back down"
    exit 1
    ;;
  *)
    echo "Unknown test: $TEST"
    exit 1
    ;;
esac
