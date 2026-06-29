FROM node:20-alpine AS base

RUN apk add --no-cache git git-filter-repo

FROM base AS backend-deps
WORKDIR /app
COPY packages/backend/package.json ./
RUN npm ci --only=production

FROM base AS backend-build
WORKDIR /app
COPY packages/backend/package.json tsconfig.json ./
COPY packages/backend/src ./src
RUN npm ci && npm run build

FROM base AS frontend-build
WORKDIR /app
COPY packages/frontend/package.json next.config.js tailwind.config.js postcss.config.js tsconfig.json ./
COPY packages/frontend/src ./src
COPY packages/frontend/index.html ./
RUN npm ci && npm run build

FROM base AS runtime
WORKDIR /app

RUN addgroup -S repoweaver && adduser -S repoweaver -G repoweaver

COPY --from=backend-build /app/dist ./dist
COPY --from=backend-deps /app/node_modules ./node_modules
COPY --from=frontend-build /app/.next ./frontend/.next
COPY --from=frontend-build /app/public ./frontend/public

RUN mkdir -p /tmp/repoweaver && chown -R repoweaver:repoweaver /tmp/repoweaver

USER repoweaver

EXPOSE 3001

ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
