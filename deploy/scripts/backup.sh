#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() {
  printf 'Backup failed: %s\n' "$1" >&2
  exit 1
}

env_file=${SVA_ENV_FILE:-/etc/sva/.env}
[[ -r $env_file ]] || fail "the Sva environment file is unavailable"
# This file is installed by the operator under the private /etc/sva directory.
# shellcheck disable=SC1090
source "$env_file" >/dev/null 2>&1 || fail "the Sva environment file could not be loaded"
[[ -n ${DATABASE_URL:-} && -n ${BACKUP_STORAGE_ACCOUNT:-} && -n ${BACKUP_AGE_RECIPIENT:-} ]] ||
  fail "database, storage account, or backup recipient is missing"

scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT

timestamp=$(date -u +%Y-%m-%dT%H%M%SZ)
blob="$timestamp.dump.age"
archive="$scratch/$blob"

# The client reads its URL from the container environment. Only ciphertext hits disk.
if ! DATABASE_URL="$DATABASE_URL" docker run --rm --pull never \
  --network "${SVA_BACKUP_NETWORK:-sva_default}" \
  --env DATABASE_URL --env PGCONNECT_TIMEOUT=15 postgres:18.7-bookworm \
  sh -ec 'exec pg_dump -Fc --dbname="$DATABASE_URL"' 2>/dev/null |
  age -r "$BACKUP_AGE_RECIPIENT" > "$archive" 2>/dev/null; then
  fail "dump or encryption did not complete"
fi

export AZURE_CONFIG_DIR="$scratch/az"
# The VM can have Blob data permissions without access to list subscriptions.
az login --identity --allow-no-subscriptions --only-show-errors --output none >/dev/null 2>&1 ||
  fail "managed identity authentication failed"
az storage blob upload --account-name "$BACKUP_STORAGE_ACCOUNT" --container-name postgres-backups \
  --name "$blob" --file "$archive" --auth-mode login --tier Cool --overwrite false \
  --only-show-errors --output none >/dev/null 2>&1 ||
  fail "encrypted blob upload failed"

printf '%s %s %s bytes\n' "$timestamp" "$blob" "$(wc -c < "$archive")"
