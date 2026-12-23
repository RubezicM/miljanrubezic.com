FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# pnpm, in the version package.json asks for
COPY package.json pnpm-lock.yaml ./
RUN npm install --global pnpm@10.9.0 && pnpm install --frozen-lockfile

COPY . .

# All optional: without Strapi the build uses the backup text in content/site.ts
ARG NEXT_PUBLIC_STRAPI_GRAPHQL_URL
ARG STRAPI_API_KEY
ARG NEXT_PUBLIC_GA_ID
ENV NEXT_PUBLIC_STRAPI_GRAPHQL_URL=${NEXT_PUBLIC_STRAPI_GRAPHQL_URL} \
    STRAPI_API_KEY=${STRAPI_API_KEY} \
    NEXT_PUBLIC_GA_ID=${NEXT_PUBLIC_GA_ID}
RUN pnpm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0

# The running server needs these too, to fetch new text from Strapi every hour.
# This puts the token inside the image, so only push it to a private registry.
ARG NEXT_PUBLIC_STRAPI_GRAPHQL_URL
ARG STRAPI_API_KEY
ENV NEXT_PUBLIC_STRAPI_GRAPHQL_URL=${NEXT_PUBLIC_STRAPI_GRAPHQL_URL} \
    STRAPI_API_KEY=${STRAPI_API_KEY}

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
