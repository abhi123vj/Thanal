#!/usr/bin/env bash
# Builds the image, runs it beside a new PostgreSQL, and tests both. Uses its
# own Compose project and ports, so it does not touch development data.
set -euo pipefail
cd "$(dirname "$0")/.."

export IMAGE_TAG=e2e APP_PORT=${E2E_APP_PORT:-53100} POSTGRES_PORT=55433 SMTP_PORT=51026 MAIL_UI_PORT=58026
export E2E_BASE_URL="http://localhost:$APP_PORT"
compose=(docker compose -p thanal-e2e --profile app)

fail() { echo "FAILED: $1" >&2; exit 1; }
finish() {
  status=$?
  if [ "$status" -ne 0 ]; then "${compose[@]}" logs --tail 50 || true; fi
  "${compose[@]}" down -v --timeout 5 >/dev/null 2>&1 || true
  exit "$status"
}
trap finish EXIT

"${compose[@]}" build --quiet app
"${compose[@]}" up -d --wait --wait-timeout 90

[ "$("${compose[@]}" exec -T app id -u)" != 0 ] || fail "the image runs as root"
echo "ok: runs as a non-root user"

if output=$(timeout 20 docker run --rm thanal:e2e 2>&1); then
  fail "the app started without configuration"
fi
grep -q '"event":"invalid_configuration"' <<<"$output" || fail "no clear configuration error: $output"
echo "ok: refuses to start without configuration"

npx playwright test "$@"

"${compose[@]}" stop --timeout 20 postgres >/dev/null 2>&1
code() { curl -s -o /dev/null -m 10 -w '%{http_code}' "$E2E_BASE_URL/api/health/$1" || true; }
[ "$(code live)" = 200 ] || fail "not live while the database is down"
[ "$(code ready)" = 503 ] || fail "ready while the database is down"
echo "ok: live but not ready without the database"

app=$("${compose[@]}" ps -q app)
docker stop --timeout 20 "$app" >/dev/null
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$app")
# 143 means it ended on SIGTERM; 137 would mean it had to be killed.
[ "$exit_code" = 143 ] || [ "$exit_code" = 0 ] || fail "unclean shutdown, exit code $exit_code"
echo "ok: shuts down on SIGTERM"
