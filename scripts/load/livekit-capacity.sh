#!/usr/bin/env bash
set -euo pipefail

: "${LIVEKIT_URL:?Set LIVEKIT_URL to the load-test LiveKit endpoint}"
: "${LIVEKIT_API_KEY:?Set LIVEKIT_API_KEY}"
: "${LIVEKIT_API_SECRET:?Set LIVEKIT_API_SECRET}"

if ! command -v lk >/dev/null 2>&1; then
  echo "Install the official LiveKit CLI first: brew install livekit-cli"
  exit 1
fi

profile="${1:-audio}"
duration="${LOAD_DURATION:-5m}"
run_id="${LOAD_RUN_ID:-$(date +%Y%m%d%H%M%S)}"
output_dir="${LOAD_OUTPUT_DIR:-output/livekit-load/${run_id}-${profile}}"
pids=()
logs=()

mkdir -p "$output_dir"

cleanup_load() {
  for pid in "${pids[@]:-}"; do
    kill "$pid" >/dev/null 2>&1 || true
  done
}
trap cleanup_load INT TERM

if [[ "$profile" == "audio" ]]; then
  # 20 private rooms x 25 participants = 500 concurrent participants.
  room_count=20
  expected_tracks=100
  for room_index in $(seq 1 "$room_count"); do
    log_file="$output_dir/room-${room_index}.log"
    lk load-test \
      --url "$LIVEKIT_URL" \
      --api-key "$LIVEKIT_API_KEY" \
      --api-secret "$LIVEKIT_API_SECRET" \
      --room "sparkypals-audio-${run_id}-${room_index}" \
      --duration "$duration" \
      --audio-publishers 5 \
      --subscribers 20 \
      --num-per-second "${LOAD_STARTS_PER_SECOND:-5}" >"$log_file" 2>&1 &
    pids+=("$!")
    logs+=("$log_file")
  done
elif [[ "$profile" == "video" ]]; then
  # 42 private rooms x 12 participants = 504 concurrent participants.
  room_count=42
  expected_tracks=32
  for room_index in $(seq 1 "$room_count"); do
    log_file="$output_dir/room-${room_index}.log"
    lk load-test \
      --url "$LIVEKIT_URL" \
      --api-key "$LIVEKIT_API_KEY" \
      --api-secret "$LIVEKIT_API_SECRET" \
      --room "sparkypals-video-${run_id}-${room_index}" \
      --duration "$duration" \
      --video-publishers 4 \
      --subscribers 8 \
      --layout 3x3 \
      --video-resolution "${LOAD_VIDEO_RESOLUTION:-medium}" \
      --num-per-second "${LOAD_STARTS_PER_SECOND:-5}" >"$log_file" 2>&1 &
    pids+=("$!")
    logs+=("$log_file")
  done
else
  echo "Usage: $0 [audio|video]"
  exit 2
fi

failed=0
for pid in "${pids[@]}"; do
  wait "$pid" || failed=1
done

# The LiveKit CLI can exit successfully even when ICE connections time out, so
# exit status alone is not an acceptance signal. Validate the subscriber table,
# connection errors, NaN rates, and observed packet loss in every room log.
node scripts/load/validate-livekit-output.mjs \
  --expected-tracks "$expected_tracks" \
  --maximum-loss-percent "${LOAD_MAXIMUM_LOSS_PERCENT:-1}" \
  "${logs[@]}" || failed=1

if [[ "$failed" -ne 0 ]]; then
  echo "LiveKit capacity test failed. Evidence: $output_dir" >&2
  exit 1
fi

echo "LiveKit capacity test passed. Evidence: $output_dir"
