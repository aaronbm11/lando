#!/usr/bin/env bash
# Shows one calculation in detail.

source "$(dirname "${BASH_SOURCE[0]}")/audit-common.sh"

[[ $# -eq 1 && -n $1 ]] || usage 'audit-get.sh <id>'

request "$(audit_path "$1")"
print_json "$body"
