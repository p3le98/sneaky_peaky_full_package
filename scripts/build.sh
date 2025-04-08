#!/bin/bash

# Exit on error
set -e

# Freeze environment variables
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=4096"
export npm_config_cache=/tmp/npm-cache
export npm_config_registry=https://registry.npmjs.org/
export npm_config_audit=false
export npm_config_fund=false
export npm_config_progress=false
export npm_config_save=false
export npm_config_save_exact=true
export npm_config_scripts_prepend_node_path=false
export npm_config_update_notifier=false

# Clean build directory
rm -rf dist
mkdir -p dist

# Install dependencies
npm ci --no-audit --no-fund --prefer-offline

# Generate SBOM
npx @cyclonedx/cyclonedx-npm --output-file sbom.json

# Build application
npm run build

# Generate build attestation
npx @sigstore/cli attest \
    --predicate-type https://slsa.dev/provenance/v0.2 \
    --predicate sbom.json \
    --output attestation.json

# Verify build reproducibility
if [ -f "previous-build-hash.txt" ]; then
    current_hash=$(find dist -type f -exec sha256sum {} \; | sort | sha256sum | cut -d' ' -f1)
    previous_hash=$(cat previous-build-hash.txt)
    
    if [ "$current_hash" != "$previous_hash" ]; then
        echo "Build reproducibility check failed!"
        exit 1
    fi
fi

# Save build hash
find dist -type f -exec sha256sum {} \; | sort | sha256sum | cut -d' ' -f1 > previous-build-hash.txt

echo "Build completed successfully!" 