FROM node:24-slim AS runtime
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --filter @budget/api
COPY apps/api apps/api
RUN pnpm --filter @budget/api build
EXPOSE 3000
CMD ["node", "apps/api/dist/index.js"]
