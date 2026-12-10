# Build context is the repository root so the web app can install its local contracts.
FROM node:22.20.0-bookworm-slim AS build
WORKDIR /src/apps/web
COPY contracts/ts /src/contracts/ts
COPY apps/web/package.json apps/web/package-lock.json apps/web/.npmrc ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --prefer-offline

ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/web ./
RUN npm run build

FROM caddy:2.11.9-alpine
COPY --from=build /src/apps/web/out /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile
EXPOSE 80 443 443/udp
