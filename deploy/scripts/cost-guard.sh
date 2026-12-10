#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C

skip() {
  printf 'Cost guard: %s\n' "$1" >&2
  exit 0
}

env_file=${SVA_ENV_FILE:-/etc/sva/.env}
[[ -r $env_file ]] || skip "environment file is unavailable; skipping"
# shellcheck disable=SC1090
source "$env_file" >/dev/null 2>&1 || skip "environment file could not be loaded; skipping"
limit=${COST_GUARD_LIMIT_USD:-70}
[[ $limit =~ ^[0-9]+([.][0-9]{1,2})?$ ]] || skip "invalid USD threshold; skipping"
if [[ ${COST_GUARD_DRY_RUN:-false} != true ]]; then
  [[ -n ${AZURE_RG:-} && -n ${AZURE_VM_NAME:-} ]] || skip "VM resource group or name is missing; skipping"
fi

scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
export AZURE_CONFIG_DIR="$scratch/az"
az login --identity --only-show-errors --output none >/dev/null 2>&1 ||
  skip "managed identity login is unavailable; skipping"

if ! usage=$(az consumption usage list --start-date "$(date -u +%Y-%m-01)" \
  --end-date "$(date -u +%F)" --only-show-errors --output json 2>/dev/null); then
  skip "usage data is temporarily unavailable; skipping"
fi
case $usage in
  ""|None|null) usage="[]" ;;
esac

if ! cost=$(jq -er '
  if type != "array" then error("invalid usage data")
  elif length == 0 then 0
  else
    map(
      if ((.currency // .billingCurrency // "USD") | ascii_upcase) != "USD"
      then error("currency mismatch")
      else .pretaxCost | tonumber
      end
    ) | add | if isfinite then (. * 100 | round) / 100 else error("invalid cost") end
  end
' <<< "$usage" 2>/dev/null); then
  skip "usage data does not contain a valid USD total; skipping"
fi

if ! awk -v cost="$cost" -v limit="$limit" 'BEGIN { exit !(cost >= limit) }'; then
  printf 'Cost guard: USD %s is below USD %s\n' "$cost" "$limit"
  exit 0
fi
if [[ ${COST_GUARD_DRY_RUN:-false} == true ]]; then
  printf 'Cost guard: dry run, would deallocate at USD %s (limit USD %s)\n' "$cost" "$limit"
  exit 0
fi

az vm deallocate -g "$AZURE_RG" -n "$AZURE_VM_NAME" --no-wait \
  --only-show-errors --output none >/dev/null 2>&1 ||
  skip "VM deallocation could not be requested"
printf 'Cost guard: requested deallocation at USD %s (limit USD %s)\n' "$cost" "$limit"
