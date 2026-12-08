#!/bin/sh
set -eu
# Restores GitHub CLI and repository settings after a workspace restore.
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
chmod u+x "$HOME/bin/gh"
[ ! -f "$HOME/.config/gh/hosts.yml" ] || chmod 600 "$HOME/.config/gh/hosts.yml"
if ! git remote get-url origin >/dev/null 2>&1; then git remote add origin https://github.com/joelwanyama/hub.git; fi
"$HOME/bin/gh" auth setup-git
"$HOME/bin/gh" auth status
