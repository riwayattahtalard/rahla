# Build stage (Go version pinned to go.mod)
FROM golang:1.26-alpine AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o main .

# Run stage
FROM alpine:3.20

WORKDIR /app

# Node is needed at runtime by the admin "sync translations" endpoint,
# which shells out to scripts/sync_translations.js.
RUN apk add --no-cache nodejs npm
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY scripts/sync_translations.js scripts/db.js scripts/

# Secrets (.env) are NOT baked into the image — compose passes them via env_file.
COPY --from=builder /app/main .

# Run as an unprivileged user. /app/uploads is created here, owned by it, so
# a named volume mounted there starts with the right owner.
RUN adduser -D -H -u 10001 app && mkdir -p /app/uploads && chown app /app/uploads
USER app

EXPOSE 8080

CMD ["./main"]
