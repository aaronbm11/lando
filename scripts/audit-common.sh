# Shared by the audit-*.sh scripts. It is not meant to be run on its own.

API_URL="${API_URL:-http://localhost:8888}"
MAX_SECONDS=10

usage() {
  echo "Usage: $1" >&2
  exit 2
}

# request <path> [curl options]: leaves the response in $body or exits with 1.
request() {
  local path=$1 response status
  shift

  if ! response=$(curl --silent --show-error --max-time "$MAX_SECONDS" \
    --write-out '\n%{http_code}' "$@" "${API_URL%/}$path"); then
    echo "Could not get a response from the API at $API_URL" >&2
    exit 1
  fi

  # curl writes the HTTP status in an additional last line.
  status=${response##*$'\n'}
  body=${response%$'\n'*}
  if [[ $status != 2* ]]; then
    print_json "$body" >&2
    exit 1
  fi
}

# Falls back to the raw text without jq, or if the text is not JSON.
print_json() {
  local pretty
  pretty=$(jq . <<<"$1" 2>/dev/null) || pretty=$1
  printf '%s\n' "$pretty"
}

# An id with other characters, such as ?, would change the requested URL.
# Replacing them is safe: the id was not a UUID, and still is not.
audit_path() {
  local LC_ALL=C
  echo "/audit/${1//[^0-9A-Za-z-]/_}"
}
