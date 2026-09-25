# Build stage
FROM golang:alpine AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -o main .

# Run stage
FROM alpine:3.19

WORKDIR /app

# Node is needed at runtime by the admin "sync translations" endpoint,
# which shells out to sync_translations.js.
RUN apk add --no-cache nodejs npm
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY sync_translations.js .

# Secrets (.env) are NOT baked into the image — compose passes them via env_file.
COPY --from=builder /app/main .

EXPOSE 8080

CMD ["./main"]
