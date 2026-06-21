# CardPilot web (Next.js) container. Build context = repo root.
# Alpine base (small, commonly cached). Prisma needs openssl; libc6-compat helps
# native modules resolve on musl.
FROM node:22-alpine

RUN apk add --no-cache openssl libc6-compat && corepack enable

WORKDIR /app

# Copy the whole workspace (node_modules/.next/.env are excluded via .dockerignore).
COPY . .

RUN pnpm install --frozen-lockfile \
  && pnpm db:generate \
  && pnpm --filter @cardpilot/web build

ENV NODE_ENV=production
EXPOSE 3100

# Apply migrations + seed, then start the server.
CMD ["sh", "-c", "pnpm db:deploy && pnpm db:seed && pnpm --filter @cardpilot/web start"]
