FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/auction-service/package.json apps/auction-service/package.json
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY libs/messaging-contracts/package.json libs/messaging-contracts/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci
COPY libs/messaging-contracts libs/messaging-contracts
COPY apps/auction-service apps/auction-service
RUN npm run build --workspace=apps/auction-service

FROM node:24-bookworm-slim AS runtime
ARG VERSION=dev
LABEL org.opencontainers.image.title="auctioncenter-auction-service"
LABEL org.opencontainers.image.version="${VERSION}"
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/auction-service/package.json apps/auction-service/package.json
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY libs/messaging-contracts/package.json libs/messaging-contracts/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci --omit=dev && chown -R node:node /app
COPY --chown=node:node libs/messaging-contracts libs/messaging-contracts
COPY --from=build --chown=node:node /app/apps/auction-service/dist apps/auction-service/dist
WORKDIR /app/apps/auction-service
USER node
EXPOSE 3003
CMD ["node", "dist/main.js"]
