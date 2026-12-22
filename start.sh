#!/usr/bin/env bash
# Huai Jiu Kopitiam: start a local web server and open the game in your browser.
# Usage: ./start.sh [port]      (default port 8000; press Ctrl+C to stop)
set -e
cd "$(dirname "$0")"
PORT="${1:-8000}"

if command -v python3 >/dev/null 2>&1; then PY=python3
elif command -v python >/dev/null 2>&1; then PY=python
else
  echo "Python 3 is needed to run the game's local server. Get it from https://www.python.org/downloads/" >&2
  exit 1
fi

echo "Starting Huai Jiu Kopitiam. Keep this window open while you play. Press Ctrl+C to stop."
exec "$PY" serve.py "$PORT"
