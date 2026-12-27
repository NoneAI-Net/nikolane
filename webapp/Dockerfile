# Steps 1 and 2 run on the computer that builds. Everything in them is plain JavaScript, so the result fits
# Intel and ARM alike and nothing has to be emulated.

# 1. Build the pages with Vite
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY vite.config.js ./
COPY web ./web
RUN npm run build

# 2. An empty folder for the data. The server itself needs no packages.
FROM --platform=$BUILDPLATFORM node:24-alpine AS folder
RUN mkdir -p /new/data && chown node:node /new/data && chmod 700 /new/data

# 3. The image that runs
FROM node:24-alpine
WORKDIR /app
# Copied with the folder around it, because only then its owner is kept
COPY --from=folder /new/ /
COPY package.json server.js api.js openapi.js sandbox.js invent.js queries.js zone.js track.js live.js sentry.js recorder.js places.js road.js copy.js dbtool.js database.js auth.js reset-password.js setup-code.js ./
COPY source ./source
# Geometry shared with the pages
COPY web/src/geo.js ./web/src/
COPY --from=build /app/dist ./dist
# Large changes need room for temporary files, and /data is the only place where the app may write. SQLite looks at this
# when it starts; database.js makes the folder.
ENV SQLITE_TMPDIR=/data/temp
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO /dev/null http://localhost:8080/healthz || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
