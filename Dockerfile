FROM mirror.gcr.io/library/node:24-alpine AS build
WORKDIR /build
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY astro.config.mjs tsconfig.json ./
COPY public ./public
COPY src ./src
# Pinned repos are fetched during pnpm build. BUILD_ID changes every run so this step never comes from the cache.
ARG BUILD_ID
RUN --mount=type=secret,id=github_token,env=GITHUB_TOKEN echo "build $BUILD_ID" && pnpm build

FROM mirror.gcr.io/library/caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /build/dist /srv
EXPOSE 80
