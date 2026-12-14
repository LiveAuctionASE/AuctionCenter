FROM node:24-alpine AS base
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY apps/users-service/package.json ./apps/users-service/

FROM base AS build
RUN npm ci --workspace=apps/api-gateway
COPY apps/api-gateway ./apps/api-gateway
RUN npm run build --workspace=apps/api-gateway

FROM base AS runtime

ARG VCS_REF=local
LABEL org.opencontainers.image.title="LiveBid API Gateway" \
      org.opencontainers.image.revision=$VCS_REF

ENV NODE_ENV=production

RUN npm ci --omit=dev --workspace=apps/api-gateway

COPY --from=build /app/apps/api-gateway/dist ./apps/api-gateway/dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api-gateway/dist/main.js"]