ARG NODE_IMAGE=node:22-slim
ARG NGINX_IMAGE=nginx:stable-alpine

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund

FROM deps AS pyodide
COPY web/scripts/fetch-pyodide-packages.js web/scripts/
RUN node web/scripts/fetch-pyodide-packages.js

FROM deps AS build
COPY server server
COPY web web
COPY content content
COPY --from=pyodide /app/web/.pyodide-cache web/.pyodide-cache
RUN npm test && npm run build \
  && find web/dist/pyodide -type f \( -name "*.whl" -o -name "*.zip" -o -name "*.wasm" -o -name "*.js" -o -name "*.json" \) -exec gzip -9 -k {} +

FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 NODE_OPTIONS=--disable-warning=ExperimentalWarning
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev -w server --no-audit --no-fund && npm cache clean --force
COPY server/src server/src
COPY server/scripts server/scripts
COPY content content
RUN mkdir -p data && chown node:node data
USER node
WORKDIR /app/server
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]

FROM ${NGINX_IMAGE} AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html
EXPOSE 8080
