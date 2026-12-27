#!/usr/bin/env bash
# Lists the latest calculations, most recent first.

source "$(dirname "${BASH_SOURCE[0]}")/audit-common.sh"

[[ $# -le 1 ]] || usage 'audit-list.sh [limit]'

if [[ $# -eq 1 ]]; then
  request /audit --get --data-urlencode "limit=$1"
else
  request /audit
fi
print_json "$body"
