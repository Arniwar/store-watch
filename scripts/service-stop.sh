#!/bin/bash

SERVICE_NAME="storewatch"

echo "Stopping $SERVICE_NAME service..."
sudo systemctl stop $SERVICE_NAME

if [ $? -eq 0 ]; then
    echo "✅ Service stopped successfully."
else
    echo "❌ Failed to stop service."
fi
