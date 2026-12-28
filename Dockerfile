# The whole app, in one image. Two other targets keep the parts apart (docker-compose.split.yml):
#   server   the API and the recording, without pages      web   the pages in nginx, which passes /api on to the server
# Steps 1 and 2 run on the computer that builds. Everything in them is plain JavaScript, so the result fits
# Intel and ARM alike and nothing has to be emulated.

# 1. Build the pages with Vite
FROM --platform=$BUILDPLATFORM node:24-alpine AS pages
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web ./
# The guides become the page /help
COPY docs /docs
RUN npm run build

# 2. An empty folder for the data. The server itself needs no packages.
FROM --platform=$BUILDPLATFORM node:24-alpine AS folder
RUN mkdir -p /new/data && chown node:node /new/data && chmod 700 /new/data

FROM nginx:stable-alpine AS web
COPY web/nginx.conf /etc/nginx/nginx.conf
COPY --from=pages /web/dist /pages
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]

FROM node:24-alpine AS server
WORKDIR /app/server
# Copied with the folder around it, because only then its owner is kept
COPY --from=folder /new/ /
COPY contract /app/contract
COPY server ./
# Large changes need room for temporary files, and /data is the only place where the app may write. SQLite looks at this
# when it starts; database.js makes the folder.
ENV SQLITE_TMPDIR=/data/temp
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO /dev/null http://localhost:8080/healthz || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]

# 3. The image that runs: the server with the pages
FROM server
COPY --from=pages /web/dist /app/web/dist
