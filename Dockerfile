FROM node:22-alpine AS ui
WORKDIR /ui
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN CI=true npm run build

FROM node:22-alpine AS api
WORKDIR /api
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production SERVE_STUDIO=true PORT=10000
WORKDIR /app
COPY --from=api /api/package.json ./
COPY --from=api /api/node_modules ./node_modules
COPY --from=api /api/dist ./dist
COPY --from=ui /ui/dist ./public
USER node
EXPOSE 10000
CMD ["node","dist/server.js"]
