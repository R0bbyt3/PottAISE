#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ ! -d node_modules/qrcode ]; then npm ci --omit=dev || exit 1; fi
node server.js
