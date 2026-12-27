#!/usr/bin/env bash
# Deletes one calculation.

source "$(dirname "${BASH_SOURCE[0]}")/audit-common.sh"

[[ $# -eq 1 && -n $1 ]] || usage 'audit-delete.sh <id>'

request "$(audit_path "$1")" --request DELETE
echo "Deleted $1"
