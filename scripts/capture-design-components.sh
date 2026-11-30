#!/usr/bin/env bash
# Captures the design studio's component references from the running Storybook.
#
# Reads the components from design.manifest.json and runs the design-studio plugin's capture.mjs for each one,
# from the Storybook target's dir (Playwright is resolved from there). Run it outside a Claude Code sandbox:
# Playwright's browser cache is not readable inside it.
#
#   bash scripts/capture-design-components.sh [ComponentName ...]
#
# No arguments: every component in the manifest. Storybook must answer on the manifest's storybooks.default.url.
# Override the plugin location with DESIGN_STUDIO_PLUGIN_DIR (default: plugins/design-studio in this repo).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
manifest="$root/design.manifest.json"
plugin="${DESIGN_STUDIO_PLUGIN_DIR:-$root/plugins/design-studio}"
capture="$plugin/skills/implement-design/scripts/capture.mjs"

[ -f "$manifest" ] || { echo "No design.manifest.json at $root" >&2; exit 1; }
[ -f "$capture" ] || { echo "capture.mjs not found at $capture" >&2; exit 1; }

# Target: storybooks.default (dir, url), as the manifest's single-target layout.
read -r dir url < <(node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const t = (m.storybooks && (m.storybooks.default || Object.values(m.storybooks)[0])) || {};
  console.log((t.dir || ".") + " " + (t.url || "http://localhost:6006"));
' "$manifest")

if ! curl -fsS -o /dev/null "$url/index.json"; then
  echo "Storybook does not answer at $url: start it first ($(node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const t = (m.storybooks && (m.storybooks.default || Object.values(m.storybooks)[0])) || {};
    console.log(t.runCommand || "storybook");
  ' "$manifest"))" >&2
  exit 1
fi

# One "name<TAB>storyId" line per component, optionally filtered by the names given as arguments.
components="$(node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const only = process.argv.slice(2).map((n) => n.toLowerCase());
  for (const c of m.components || []) {
    if (only.length && !only.includes(c.name.toLowerCase())) continue;
    if (c.storyId) console.log(c.name + "\t" + c.storyId);
  }
' "$manifest" "$@")"

[ -n "$components" ] || { echo "No matching component with a storyId in the manifest" >&2; exit 1; }

failed=0
while IFS=$'\t' read -r name story; do
  echo "== $name ($story)"
  if ! (cd "$root/$dir" && node "$capture" component "$name" \
    --storybook-url "$url" --story-id "$story" --manifest "$manifest"); then
    echo "!! $name failed" >&2
    failed=$((failed + 1))
  fi
done <<< "$components"

if [ "$failed" -gt 0 ]; then
  echo "$failed capture(s) failed" >&2
  exit 1
fi
echo "All captures done"
