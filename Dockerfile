FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY server/package*.json ./server/
RUN npm ci --prefix server

COPY client/package*.json ./client/
RUN npm ci --prefix client

COPY client ./client
RUN npm --prefix client run build

FROM node:24-bookworm-slim

WORKDIR /app

COPY server/package*.json ./server/
RUN npm ci --omit=dev --prefix server

COPY server/src ./server/src
COPY database ./database
COPY templates ./templates
COPY --from=build /app/client/dist ./client/dist

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4000 \
    MEDIA_ROOT=/app/server/storage/media

EXPOSE 4000

CMD ["npm", "--prefix", "server", "start"]
