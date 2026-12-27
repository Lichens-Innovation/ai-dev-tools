#!/usr/bin/env bash
# Captures the raw API requests of a new Claude Code session (system prompt, tools, reminders).
# Usage: bash capture-prompt.sh [claude args...]   (in a normal terminal, from the project to measure)
#        CAPTURE_DIR=<dir> overrides the output directory.
#
# It opens an interactive session that sends "hi"; exit it once Claude has answered.
# The files stay on this machine but hold your CLAUDE.md and account context: don't share them.

set -euo pipefail
umask 077

command -v claude >/dev/null || { echo "claude not found in PATH" >&2; exit 127; }

out="${CAPTURE_DIR:-/tmp/claude-$(id -u)/prompt-capture/$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"

# Raw bodies are only written with a logs exporter on. Point it at a closed local port,
# so that nothing reaches a telemetry backend set in the shell.
unset OTEL_EXPORTER_OTLP_LOGS_ENDPOINT OTEL_EXPORTER_OTLP_HEADERS OTEL_EXPORTER_OTLP_LOGS_HEADERS
status=0
CLAUDE_CODE_ENABLE_TELEMETRY=1 \
OTEL_LOGS_EXPORTER=otlp \
OTEL_METRICS_EXPORTER=none \
OTEL_TRACES_EXPORTER=none \
OTEL_EXPORTER_OTLP_PROTOCOL=http/json \
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:9 \
OTEL_LOG_RAW_API_BODIES="file:$out" \
  claude "hi" "$@" || status=$?

count="$(find "$out" -type f -name '*.request.json' | wc -l | tr -d ' ')"
if [ "$count" -eq 0 ]; then
  echo "Nothing captured in $out (claude exit code $status)." >&2
  exit 1
fi
echo "Captured $count request(s) in $out"
