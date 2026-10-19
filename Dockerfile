# syntax=docker/dockerfile:1.7
# openNutrition: multi-stage build.
#   target "app"   (default)  - the Next.js standalone server, small runtime image
#   target "app-claude"       - the same plus the Claude Agent SDK, for the "Claude (subscription)"
#                               photo provider (about +280 MB; see docs/ai-claude.md)
#   target "tools"            - full dependencies for seeding, imports and migrations
#
# The stage order matters: Docker builds the last stage when no target is named, so "app" stays last.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM deps AS tools
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
CMD ["npm", "run", "db:migrate"]

# Only the SDK and the one native runtime npm picked for this platform (linux-x64 or linux-arm64,
# glibc), not the rest of the dev dependencies.
FROM deps AS claude-runtime
RUN mkdir -p /out/@anthropic-ai \
 && cp -r node_modules/@anthropic-ai/claude-agent-sdk node_modules/@anthropic-ai/claude-agent-sdk-linux-* /out/@anthropic-ai/

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 AUTO_MIGRATE=true UPLOAD_DIR=/data/uploads DATA_DIR=/data
RUN groupadd -r app && useradd -r -g app -d /app app && mkdir -p /data/uploads && chown -R app:app /data
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/drizzle ./drizzle
USER app
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]

# Opt-in: docker build --target app-claude .   or   APP_TARGET=app-claude docker compose up -d --build
# Owned by root, so the app user can run the runtime but not change it.
FROM runtime AS app-claude
COPY --from=claude-runtime /out/ ./node_modules/

# Last, so that a plain `docker build .` keeps producing the image without any AI runtime.
FROM runtime AS app
