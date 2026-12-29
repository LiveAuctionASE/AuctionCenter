FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY libs/messaging-contracts/package.json libs/messaging-contracts/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci
COPY libs/messaging-contracts libs/messaging-contracts
COPY apps/users-service apps/users-service
RUN npm run build --workspace=apps/users-service

FROM node:24-bookworm-slim AS runtime
ARG VERSION=dev
LABEL org.opencontainers.image.title="auctioncenter-users-service"
LABEL org.opencontainers.image.version="${VERSION}"
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/users-service/package.json apps/users-service/package.json
COPY apps/api-gateway/package.json apps/api-gateway/package.json
COPY libs/messaging-contracts/package.json libs/messaging-contracts/package.json
COPY docker/prepare-workspaces.sh docker/prepare-workspaces.sh
RUN sh docker/prepare-workspaces.sh && npm ci --omit=dev && chown -R node:node /app
COPY --chown=node:node libs/messaging-contracts libs/messaging-contracts
COPY --from=build --chown=node:node /app/apps/users-service/dist apps/users-service/dist
WORKDIR /app/apps/users-service
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
