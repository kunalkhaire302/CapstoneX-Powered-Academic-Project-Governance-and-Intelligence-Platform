#!/usr/bin/env bash
set -euo pipefail

: "${DEPLOY_HOOK:?}" "${REVISION:?}" "${HEALTH_URL:?}"
[[ "$REVISION" =~ ^[a-f0-9]{40}$ ]]
curl --silent --show-error --fail --max-time 30 --request POST \
  --url-query "ref=$REVISION" --output /dev/null "$DEPLOY_HOOK"

for attempt in {1..60}; do
  if curl --fail --silent --max-time 10 "$HEALTH_URL" | jq --exit-status --arg sha "$REVISION" \
    '.revision == $sha and (.status == "ready" or .status == "healthy")' >/dev/null; then
    exit 0
  fi
  sleep 10
done
echo 'The tested revision did not report ready within the deployment window.' >&2
exit 1
