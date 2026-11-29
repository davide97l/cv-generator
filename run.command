#!/bin/bash
# Double-click to start the CV Editor and open it in your browser.
cd "$(dirname "$0")"
PORT="${PORT:-8765}"

python3 server.py &
SERVER_PID=$!

sleep 1
open "http://localhost:${PORT}"
wait "$SERVER_PID"
