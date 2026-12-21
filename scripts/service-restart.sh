#!/bin/bash

SERVICE_NAME="storewatch"

echo "Restarting $SERVICE_NAME service..."
sudo systemctl restart $SERVICE_NAME

if [ $? -eq 0 ]; then
    echo "✅ Service restarted successfully."
    sudo systemctl status $SERVICE_NAME --no-pager
else
    echo "❌ Failed to restart service."
fi
