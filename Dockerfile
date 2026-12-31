FROM node:24-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PATH"
RUN corepack enable
COPY . /app
WORKDIR /app

FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --prod --frozen-lockfile

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm run build

FROM base
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=build /app/instrumentation.js /app/instrumentation.js
COPY --from=build /app/.output/ /app/.output

ENV PORT=80
ENV HOST=0.0.0.0

EXPOSE 80

CMD [ "node", "--import", "/app/instrumentation.js", "/app/.output/server/index.mjs" ]
