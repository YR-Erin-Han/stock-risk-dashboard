#!/bin/zsh
cd -- "${0:A:h}"
PYTHONDONTWRITEBYTECODE=1 python3 -B server.py --port 8050
