# Multi-stage build for reproducible builds
FROM node:20-slim AS builder

# Freeze Node.js and npm versions
ENV NODE_VERSION=20.11.1 \
    NPM_VERSION=10.2.4

# Install build dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Set up build environment
WORKDIR /app
COPY package*.json ./

# Install dependencies with frozen versions
RUN npm ci --no-audit --no-fund --prefer-offline

# Copy source code
COPY . .

# Generate SBOM
RUN npx @cyclonedx/cyclonedx-npm --output-file sbom.json

# Build application
RUN npm run build

# Generate build attestation
RUN npx @sigstore/cli attest \
    --predicate-type https://slsa.dev/provenance/v0.2 \
    --predicate sbom.json \
    --output attestation.json

# Final stage
FROM node:20-slim

# Copy built application and attestations
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/sbom.json ./sbom.json
COPY --from=builder /app/attestation.json ./attestation.json

# Set up runtime environment
ENV NODE_ENV=production
WORKDIR /app

# Run application
CMD ["node", "dist/index.js"] 