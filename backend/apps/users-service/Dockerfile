FROM node:24-alpine AS base
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY apps/users-service/package.json ./apps/users-service/

FROM base AS build
RUN npm ci --workspace=apps/users-service
COPY apps/users-service ./apps/users-service
RUN npm run build --workspace=apps/users-service

FROM base AS runtime

ARG VCS_REF=local
LABEL org.opencontainers.image.title="LiveBid Users Service" \
      org.opencontainers.image.revision=$VCS_REF

ENV NODE_ENV=production

RUN npm ci --omit=dev --workspace=apps/users-service

COPY --from=build /app/apps/users-service/dist ./apps/users-service/dist

USER node
EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/v1/health/database').then(async r => process.exit(r.ok && (await r.json()).status === 'connected' ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/users-service/dist/main.js"]