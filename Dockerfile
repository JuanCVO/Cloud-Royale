FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY shared ./shared
COPY Skin/src/character ./Skin/src/character
COPY src ./src
ARG VITE_ASSETS_URL=
ENV VITE_ASSETS_URL=$VITE_ASSETS_URL
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json tsconfig.json server.ts ./
COPY server ./server
COPY shared ./shared
COPY Skin/src/character/characterConfig.ts ./Skin/src/character/characterConfig.ts
USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "server.ts"]
