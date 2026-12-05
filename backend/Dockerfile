# Build frontend
FROM node:24-alpine AS frontend-builder

WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

# Build backend
FROM golang:1.27-alpine AS backend-builder

WORKDIR /app

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ .
RUN go build -o server ./cmd/server/main.go

FROM alpine:3.25

WORKDIR /root/

COPY --from=backend-builder /app/server .
#COPY --from=backend-builder /app/assets ./assets
COPY --from=frontend-builder /app/dist ./dist

EXPOSE 8042

CMD ["./server"]
