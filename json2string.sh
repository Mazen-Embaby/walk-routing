#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CATALOG_FILE="$SCRIPT_DIR/../airflow/config/GTFS_CATALOG.json"

if [ ! -f "$CATALOG_FILE" ]; then
    echo "Error: GTFS_CATALOG.json not found at $CATALOG_FILE" >&2
    exit 1
fi

# Compress and Base64 encode the JSON to avoid all escaping issues
if command -v jq >/dev/null 2>&1; then
    json_string=$(jq -c '.' "$CATALOG_FILE" | base64 -w 0)
else
    json_string=$(python3 -c '
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)
sys.stdout.write(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
' "$CATALOG_FILE" | base64 -w 0)
fi

if [ -z "$json_string" ]; then
    echo "Error: Encoded GTFS_CATALOG string is empty" >&2
    exit 1
fi

echo "Base64 string length: ${#json_string}"

# Safely update .env and .env.development using python
printf '%s' "$json_string" | python3 -c '
import os
import re
import sys

base_dir = sys.argv[1]
json_str = sys.stdin.read().strip()

for name in [".env", ".env.development"]:
    env_file = os.path.join(base_dir, name)
    if not os.path.exists(env_file) and name != ".env":
        continue
    try:
        with open(env_file, "r", encoding="utf-8") as f:
            content = f.read()
    except FileNotFoundError:
        content = ""

    if re.search(r"^GTFS_CATALOG=.*", content, re.MULTILINE):
        content = re.sub(
            r"^GTFS_CATALOG=.*",
            lambda m: f"GTFS_CATALOG=\"{json_str}\"",
            content,
            flags=re.MULTILINE,
        )
    else:
        if content and not content.endswith("\n"):
            content += "\n"
        content += f"GTFS_CATALOG=\"{json_str}\"\n"

    with open(env_file, "w", encoding="utf-8") as f:
        f.write(content)
' "$SCRIPT_DIR"

echo "Updated GTFS_CATALOG in .env and .env.development successfully (Base64)!"
