FROM node:22-slim AS base
RUN npm install -g pnpm@10.34.9 && npm cache clean --force
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile && pnpm web:build

FROM base
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 4310
CMD ["node", "--import", "tsx", "apps/api/src/index.ts"]
