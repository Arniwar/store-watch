#!/bin/bash

# Exit on error
set -e

SERVICE_NAME="storewatch"

echo "🔄 Updating $SERVICE_NAME..."

# 1. Install dependencies
echo "📦 Installing dependencies..."
npm install

# 2. Database migrations (deploy mode for non-interactive)
echo "🗄️ Checking database migrations..."
npx prisma migrate deploy

# 3. Build the application
echo "🏗️ Rebuilding the application..."
npm run build

# 4. Restart the service
echo "🚀 Restarting service..."
sudo systemctl restart $SERVICE_NAME

if [ $? -eq 0 ]; then
    echo "✅ Update complete. Service is running."
    sudo systemctl status $SERVICE_NAME --no-pager
else
    echo "❌ Service failed to restart."
fi
