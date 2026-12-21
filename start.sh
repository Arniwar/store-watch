#!/bin/bash

# Exit on error
set -e

echo "🚀 Starting StoreWatch setup..."

# 1. Install dependencies
echo "📦 Installing dependencies..."
npm install

# 2. Run database migrations
echo "🗄️ Running database migrations..."
npx prisma migrate deploy

# 3. Build the application
echo "🏗️ Building the application..."
npm run build

# 4. Start the application
echo "🌟 Starting the application on port ${PORT:-3069}"
npm start
