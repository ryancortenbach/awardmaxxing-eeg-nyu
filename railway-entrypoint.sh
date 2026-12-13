#!/bin/sh
set -eu
if [ -f /app/state/.production-active ]; then
  export AWARD_DATA_DIR=/app/state/production
  export AWARD_PUBLIC_ORIGIN=https://awardmaxxing.com
  export AWARD_STAGING=0
  unset AWARD_APPLY_LIVE
  export AWARD_TRUST_CLOUDFLARE_IP=1
  export NODE_EXTRA_CA_CERTS=/app/state/production/supabase-ca.crt
  set -- --env-file=/app/state/production/runtime.env \
    --env-file-if-exists=/app/state/production/stripe.env \
    --env-file-if-exists=/app/state/production/mail.env \
    --env-file-if-exists=/app/state/production/supabase.env \
    --env-file-if-exists=/app/state/production/claude.env
else
  set --
  if [ -z "${AWARD_PUBLIC_ORIGIN:-}" ] && [ -n "${RAILWAY_PUBLIC_DOMAIN:-}" ]; then
    export AWARD_PUBLIC_ORIGIN="https://$RAILWAY_PUBLIC_DOMAIN"
  fi
fi
install -d -m 700 -o node -g node "$AWARD_DATA_DIR"
if [ ! -f "$AWARD_DATA_DIR/.tunnel-active" ]; then
  exec gosu node node "$@" /app/accounts.mjs
fi

gosu node node "$@" /app/accounts.mjs &
app=$!
tunnel=
creator=
finish() {
  [ -z "$tunnel" ] || kill "$tunnel" 2>/dev/null || true
  [ -z "$creator" ] || kill "$creator" 2>/dev/null || true
  kill "$app" 2>/dev/null || true
  wait "$app" 2>/dev/null || true
  [ -z "$creator" ] || wait "$creator" 2>/dev/null || true
}
trap finish EXIT
trap 'exit 0' INT TERM
if [ -f "$AWARD_DATA_DIR/creator/provider.env" ]; then
  AWARD_CREATOR_DATA_DIR="$AWARD_DATA_DIR/creator" AWARD_CREATOR_PORT=4211 \
    gosu node node --env-file="$AWARD_DATA_DIR/mail.env" \
    --env-file="$AWARD_DATA_DIR/creator/provider.env" /app/creator-release/creator-service.mjs &
  creator=$!
fi
gosu node cloudflared --no-autoupdate --config "$AWARD_DATA_DIR/tunnel.yml" tunnel run &
tunnel=$!
while kill -0 "$app" 2>/dev/null && kill -0 "$tunnel" 2>/dev/null; do
  if [ -n "$creator" ] && ! kill -0 "$creator" 2>/dev/null; then
    printf '%s\n' 'Creator service stopped.' >&2
    creator=
  fi
  sleep 1
done
exit 1
