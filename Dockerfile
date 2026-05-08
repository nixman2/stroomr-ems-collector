FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY collector/package.json collector/package-lock.json ./
RUN npm ci

COPY collector/ ./
RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache libc6-compat

COPY collector/package.json collector/package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/generated/collector-registry.json ./src/generated/collector-registry.json

EXPOSE 4050

HEALTHCHECK --interval=10s --timeout=5s --retries=12 --start-period=25s \
  CMD node -e "fetch('http://127.0.0.1:4050/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
