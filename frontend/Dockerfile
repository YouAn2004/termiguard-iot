# ==============================================================================
# TermaGuard.AI Frontend - Multi-Stage Production Build (Vue 3 + Vite -> Nginx)
# ==============================================================================
FROM node:22-alpine AS build

WORKDIR /app

# Install dependencies first for Docker layer caching
COPY package.json package-lock.json* ./
RUN npm ci

# Copy frontend source and build production bundle
COPY . .

ARG VITE_API_BASE=/api/v1
ARG VITE_WS_BASE=auto
ARG VITE_USE_MOCK=false

ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_WS_BASE=$VITE_WS_BASE
ENV VITE_USE_MOCK=$VITE_USE_MOCK

RUN npm run build

# ==============================================================================
# Runtime Stage: Lightweight Nginx Reverse Proxy & Static Asset Server
# ==============================================================================
FROM nginx:1.27-alpine

RUN apk add --no-cache curl

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -fsS http://localhost:80/ > /dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
