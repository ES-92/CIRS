#!/usr/bin/env bash
set -euo pipefail
export CRIS_DB_URL=${CRIS_DB_URL:-"sqlite:///cris.db"}
export CRIS_JWT_SECRET=${CRIS_JWT_SECRET:-"CHANGE_ME_DEV_SECRET"}
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
