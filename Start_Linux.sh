#!/bin/bash
cd "$(dirname "$0")"
(sleep 1 && xdg-open "http://localhost:8000" 2>/dev/null || sensible-browser "http://localhost:8000" 2>/dev/null) &
python3 server.py
