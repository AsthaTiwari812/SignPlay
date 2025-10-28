# Multi-stage Docker build for SignPlay application
# Optimized for production deployment

# Stage 1: Dependencies
FROM node:18-alpine AS deps
WORKDIR /app

# Install system dependencies with security updates
RUN apk add --no-cache libc6-compat curl && \
    apk upgrade --no-cache

# Copy package files
COPY package*.json ./
COPY backend/package*.json ./backend/

# Install dependencies with optimizations
RUN npm ci --only=production --no-audit --no-fund && \
    npm cache clean --force
RUN cd backend && \
    npm ci --only=production --no-audit --no-fund && \
    npm cache clean --force

# Remove unnecessary files
RUN find . -name "*.md" -delete && \
    find . -name "*.txt" -delete && \
    find . -name "LICENSE*" -delete

# Stage 2: Build frontend
FROM node:18-alpine AS frontend-builder
WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy dependencies
COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./

# Copy source code (excluding unnecessary files)
COPY components ./components
COPY app ./app
COPY styles ./styles
COPY utils ./utils
COPY hooks ./hooks
COPY lib ./lib
COPY public ./public
COPY next.config.mjs ./
COPY tailwind.config.js ./
COPY postcss.config.mjs ./
COPY tsconfig.json ./
COPY .env.production .env.local

# Build frontend with optimizations
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV GENERATE_SOURCEMAP=false
RUN npm run build:frontend

# Remove development dependencies
RUN rm -rf node_modules && \
    npm ci --only=production --no-audit --no-fund

# Stage 3: Build backend
FROM node:18-alpine AS backend-builder
WORKDIR /app

# Copy backend dependencies
COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY backend/ ./backend/

# Build backend (if needed)
ENV NODE_ENV=production
RUN cd backend && npm run build

# Stage 4: Production image
FROM node:18-alpine AS production
WORKDIR /app

# Install system dependencies and security updates
RUN apk add --no-cache \
    dumb-init \
    curl \
    ca-certificates \
    tini \
    && apk upgrade --no-cache \
    && rm -rf /var/cache/apk/*

# Create non-root user with specific UID/GID
RUN addgroup -g 1001 -S nodejs && \
    adduser -S signplay -u 1001 -G nodejs

# Copy production dependencies (optimized)
COPY --from=frontend-builder --chown=signplay:nodejs /app/node_modules ./node_modules
COPY --from=deps --chown=signplay:nodejs /app/backend/node_modules ./backend/node_modules

# Copy built applications
COPY --from=frontend-builder --chown=signplay:nodejs /app/.next/standalone ./
COPY --from=frontend-builder --chown=signplay:nodejs /app/.next/static ./.next/static
COPY --from=frontend-builder --chown=signplay:nodejs /app/public ./public
COPY --from=backend-builder --chown=signplay:nodejs /app/backend ./backend

# Copy configuration and essential scripts
COPY --chown=signplay:nodejs package.json ./
COPY --chown=signplay:nodejs next.config.mjs ./
COPY --chown=signplay:nodejs config ./config
COPY --chown=signplay:nodejs utils ./utils
COPY --chown=signplay:nodejs scripts/health-check.js ./scripts/

# Create necessary directories with proper permissions
RUN mkdir -p uploads logs backend/uploads backend/logs tmp && \
    chown -R signplay:nodejs uploads logs backend/uploads backend/logs tmp && \
    chmod 755 uploads logs backend/uploads backend/logs tmp

# Switch to non-root user
USER signplay

# Set production environment variables
ENV NODE_ENV=production
ENV PORT=5000
ENV FRONTEND_PORT=3000
ENV BACKEND_PORT=5000
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Expose ports
EXPOSE 3000 5000

# Enhanced health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node scripts/health-check.js http://localhost:3000/api/health http://localhost:5000/api/health || exit 1

# Use tini for proper signal handling
ENTRYPOINT ["tini", "--"]
CMD ["npm", "run", "start:full"]