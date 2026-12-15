FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci
COPY apps/api-gateway apps/api-gateway
RUN npm run build --workspace=apps/api-gateway

FROM node:24-bookworm-slim AS runtime
ARG VERSION=dev
LABEL org.opencontainers.image.title="auctioncenter-api-gateway"
LABEL org.opencontainers.image.version="${VERSION}"
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci --omit=dev && chown -R node:node /app
COPY --from=build --chown=node:node /app/apps/api-gateway/dist apps/api-gateway/dist
WORKDIR /app/apps/api-gateway
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
