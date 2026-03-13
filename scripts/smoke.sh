#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE_URL:-http://127.0.0.1:3000}"

echo "[1/3] create adventure"
RESP=$(curl -sS -X POST "$BASE/api/adventures" \
  -F 'title=Smoke Adventure' \
  -F 'text=在风暴中寻找失落的钥石' \
  -F 'enablePixelCover=true')

ID=$(printf '%s' "$RESP" | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j["id"])')
SHARE=$(printf '%s' "$RESP" | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j["shareId"])')
ROOM=$(printf '%s' "$RESP" | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j.get("roomCode",""))')
TITLE=$(printf '%s' "$RESP" | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j["skeleton"]["title"])')

echo "created id=$ID shareId=$SHARE roomCode=$ROOM title=$TITLE"

echo "[2/3] branch play"
curl -sS -X POST "$BASE/api/adventures/$ID/branches" \
  -H 'Content-Type: application/json' \
  -d '{"nodeIndex":0,"choice":"A"}' | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j["summary"])'

echo "[3/3] consistency"
curl -sS -X POST "$BASE/api/adventures/$ID/consistency" | python3 -c 'import json,sys; print(json.load(sys.stdin)["warnings"][0])'

if [ -n "$ROOM" ]; then
  echo "[extra] room join"
  curl -sS -X POST "$BASE/api/rooms/join" \
    -H 'Content-Type: application/json' \
    -d '{"roomCode":"'"$ROOM"'","nickname":"smoke_tester"}' | python3 -c 'import json,sys; j=json.load(sys.stdin); print("players:", ",".join([p["nickname"] for p in j.get("players",[])]))'
fi

echo "share url: $BASE/share/$SHARE"
