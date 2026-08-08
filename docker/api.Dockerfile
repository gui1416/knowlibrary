FROM node:24-alpine AS dependencies
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY api/package.json api/package.json
COPY web/package.json web/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
COPY api api
RUN pnpm --dir api build
RUN pnpm --filter api deploy --prod /output/api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN apk add --no-cache wget && corepack enable
COPY --from=build /output/api/node_modules ./node_modules
COPY --from=build /output/api/package.json ./package.json
COPY --from=build /workspace/api/dist ./dist
COPY --from=build /workspace/api/prisma ./prisma
COPY --from=build /workspace/api/prisma.config.ts ./prisma.config.ts
USER node
EXPOSE 3000
CMD ["sh", "-c", "pnpm prisma:deploy && node dist/main.js"]
