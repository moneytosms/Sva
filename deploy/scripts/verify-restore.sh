#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() {
  printf 'Restore check failed: %s\n' "$1" >&2
  exit 1
}

if (( $# != 2 )); then
  printf 'Usage: %s <encrypted-file|--latest> <age-key-file>\n' "$0" >&2
  exit 2
fi
archive=$1
key_file=$2
[[ -r $key_file ]] || fail "the offline age key is unreadable"

scratch=
container=
cleanup() {
  if [[ -n $container ]]; then
    docker rm -f -v "$container" >/dev/null 2>&1 || true
  fi
  if [[ -n $scratch ]]; then
    rm -rf -- "$scratch"
  fi
}
trap cleanup EXIT

if [[ $archive == --latest ]]; then
  # This path uses the off-VM operator's existing Azure CLI login.
  if [[ -z ${BACKUP_STORAGE_ACCOUNT:-} ]]; then
    env_file=${SVA_ENV_FILE:-/etc/sva/.env}
    [[ -r $env_file ]] || fail "the backup storage account is missing"
    # shellcheck disable=SC1090
    source "$env_file" >/dev/null 2>&1 || fail "the Sva environment file could not be loaded"
  fi
  [[ -n ${BACKUP_STORAGE_ACCOUNT:-} ]] || fail "the backup storage account is missing"
  blob=$(az storage blob list --account-name "$BACKUP_STORAGE_ACCOUNT" --container-name postgres-backups \
    --auth-mode login --only-show-errors \
    --query "sort_by([?ends_with(name, '.dump.age')], &properties.lastModified)[-1].name" \
    --output tsv 2>/dev/null) || fail "the backup list could not be read"
  [[ -n $blob && $blob != None && $blob != null ]] || fail "no encrypted backup was found"
  scratch=$(mktemp -d)
  archive="$scratch/latest.dump.age"
  az storage blob download --account-name "$BACKUP_STORAGE_ACCOUNT" --container-name postgres-backups \
    --name "$blob" --file "$archive" --auth-mode login --only-show-errors --output none \
    >/dev/null 2>&1 || fail "the encrypted backup could not be downloaded"
fi
[[ -r $archive ]] || fail "the encrypted archive is unreadable"

# No ports or network are attached. Trust authentication is confined to this scratch container.
container=$(docker run --detach --rm --pull never --network none \
  -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=sva postgres:18.7-bookworm \
  2>/dev/null) || fail "the local Postgres scratch container could not be started"

ready=false
for _ in {1..30}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d sva >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
[[ $ready == true ]] || fail "the scratch database did not become ready"

# A database dump contains its RLS policies but not the cluster role they reference.
docker exec "$container" psql -X -U postgres -d sva -v ON_ERROR_STOP=1 \
  -c 'CREATE ROLE sva_app NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE' \
  >/dev/null 2>&1 || fail "the scratch restore role could not be created"
if ! age -d -i "$key_file" -- "$archive" 2>/dev/null |
  docker exec -i "$container" pg_restore -U postgres -d sva --exit-on-error \
    --no-owner --no-privileges >/dev/null 2>&1; then
  fail "decryption or Postgres restore did not complete"
fi

count=$(docker exec "$container" psql -X -U postgres -d sva -v ON_ERROR_STOP=1 -At \
  -c "SELECT count(*) FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        AND table_name IN ('user', 'subjects', 'care_links', 'audit_log')" 2>/dev/null) ||
  fail "the restored schema could not be queried"
[[ $count == 4 ]] || fail "one or more required tables are missing"
printf 'Restore check passed: user, subjects, care_links, audit_log\n'
