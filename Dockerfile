FROM cloudflare/cloudflared:latest AS tunnel
FROM node:26.9.0-bookworm-slim
WORKDIR /app
COPY --from=tunnel /usr/local/bin/cloudflared /usr/local/bin/cloudflared
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates chromium gosu && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY creator-release/package.json creator-release/package-lock.json ./creator-release/
RUN npm ci --prefix creator-release --omit=dev --no-audit --no-fund
COPY --chown=node:node . .
ENV AWARD_BIND_HOST=0.0.0.0 AWARD_DATA_DIR=/app/state CHROME_PATH=/usr/bin/chromium
ENTRYPOINT ["/bin/sh", "/app/railway-entrypoint.sh"]
