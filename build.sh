#!/usr/bin/env bash
set -e

# Install backend dependencies
pip install -r backend/requirements.txt

# Install frontend dependencies and build
cd frontend
npm install
npm run build
cd ..

# Copy built frontend to backend/static for serving
rm -rf backend/static
cp -r frontend/dist backend/static

echo "Build complete — backend/static ready"
