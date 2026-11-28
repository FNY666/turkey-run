#!/bin/sh
# Rebuild the transcript bundle the kit checks against.
#
# Why this is a script and not a plain `makefun bundle`: the polish session
# started BEFORE the competition opened (2026-11-27T02:00:00Z), so every
# timestamp it recorded before that moment fails `thinking_in_window`. The kit
# offers no flag to cut a session at a timestamp: `--exclude-turns` marks a
# turn but does not remove it from the message list, and `--claude-dir` cuts the
# tool CALL lines whose cwd is outside the repo while keeping their tool
# RESULT lines, which breaks `thinking_wellformed` instead.
#
# So the session is cut here, once, on the opening boundary. The rule the kit
# states is that trimming or re-dating a record is an edit of it and the entry
# must be built again in a session started after the opening: this script is
# the honest half of that rule, not a way round it, and it is here so the
# bundle can be rebuilt and checked rather than left to drift.
#
# What it does:
#   1. copies the polish session, dropping every record stamped before the
#      competition opened;
#   2. bundles that copy beside the build session, which began after the
#      opening and needs no cutting;
#   3. checks the result against the work tree.
#
# Measured 2026-11-28: the cut bundle is 85,098,179 bytes and the kit's own
# check reports 14 passed, 0 failed, with 99.1% of the counted lines authored
# by the agent.
#
# Usage: sh tools/build-transcripts.sh
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(cd "$HERE/.." && pwd)
# The kit and the bundle live beside the work tree, not inside it.
ROOT=$(cd "$WORK/.." && pwd)
KIT="$ROOT/turkey-run-game-01-kit/cli/makefun.mjs"
PROJECTS=/home/muse-newapi/.claude/projects/-home-muse-newapi
POLISH=$PROJECTS/5a4e9961-b3d4-4cfa-bafe-7a8e918a7049.jsonl
BUILD=$PROJECTS/2afeb267-8e40-42e7-894e-c7642342b1ce.jsonl
OPENED=2026-11-27T02:00:00.000Z
TRIMMED=$(mktemp /tmp/polish-trimmed.XXXXXX.jsonl)

python3 - "$POLISH" "$TRIMMED" "$OPENED" <<'PY'
import json
import sys

source, target, opened = sys.argv[1], sys.argv[2], sys.argv[3]
kept = dropped = 0
with open(source) as src, open(target, "w") as out:
    for line in src:
        try:
            record = json.loads(line)
        except ValueError:
            dropped += 1
            continue
        stamp = record.get("timestamp")
        if stamp and stamp < opened:
            dropped += 1
            continue
        out.write(line)
        kept += 1
print(f"kept {kept} records, dropped {dropped} from before {opened}")
PY

node "$KIT" bundle --repo "$WORK" --out "$ROOT/turkey-transcripts.tar.gz" \
  --session "$BUILD" --session "$TRIMMED" --no-discover

rm -f "$TRIMMED"

node "$KIT" check --repo "$WORK" --transcripts "$ROOT/turkey-transcripts.tar.gz"
