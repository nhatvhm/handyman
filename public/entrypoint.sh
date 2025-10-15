#!/bin/bash
set -e

APP_DIR="/home/tranthi/handyman"
INDEX_FILE="$APP_DIR/index.html"

echo "[Entrypoint] Replacing environment variables in $INDEX_FILE..."

# Replace placeholder inside index.html by value from .env.production or .env.sandbox
sed -i "s|%REACT_APP_BACKEND_URL%|${REACT_APP_BACKEND_URL}|g" "$INDEX_FILE"
sed -i "s|%REACT_APP_SANDBOX_SDK%|${REACT_APP_SANDBOX_SDK}|g" "$INDEX_FILE"

echo "[Entrypoint] Done! Environment applied:"
echo "  REACT_APP_BACKEND_URL=${REACT_APP_BACKEND_URL}"
echo "  REACT_APP_SANDBOX_SDK=${REACT_APP_SANDBOX_SDK}"

# Run command (serve)
exec /root/.nvm/versions/node/v23.1.0/bin/serve -s "$APP_DIR" -l 3001