FROM node:22-bookworm-slim AS dependencies
WORKDIR /app

COPY package.json package-lock.json ./
COPY services/realtime/package.json ./services/realtime/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
RUN npm ci --omit=dev --workspace @sparkypals/realtime --include-workspace-root=false

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json tsconfig.json ./
COPY services/realtime ./services/realtime
COPY packages/contracts ./packages/contracts
COPY realtime ./realtime
COPY lib/server/config.ts ./lib/server/config.ts
COPY lib/server/log.ts ./lib/server/log.ts
COPY --from=dependencies /app/node_modules ./node_modules

USER node
EXPOSE 3010
CMD ["npm", "run", "start", "--workspace", "@sparkypals/realtime"]
