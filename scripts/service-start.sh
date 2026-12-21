#!/bin/bash

SERVICE_NAME="storewatch"

echo "Starting $SERVICE_NAME service..."
sudo systemctl start $SERVICE_NAME

if [ $? -eq 0 ]; then
    echo "✅ Service started successfully."
    sudo systemctl status $SERVICE_NAME --no-pager
else
    echo "❌ Failed to start service."
fi
