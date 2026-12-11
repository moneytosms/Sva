#!/usr/bin/env bash
# Offline configuration and cost guard verification. No real Azure CLI is used.
set -euo pipefail

cd "$(dirname "$0")/../.."

for script in deploy/scripts/{backup,verify-restore,cost-guard,check-bootstrap}.sh; do
  bash -n "$script"
done

python=${SVA_BOOTSTRAP_PYTHON:-python3}
bash_bin=$(command -v bash)
if command -v cygpath >/dev/null 2>&1; then
  bash_bin=$(cygpath -w "$bash_bin")
fi

"$python" - "$bash_bin" <<'PY'
from configparser import ConfigParser
from pathlib import Path
import json
import shlex
import subprocess
import sys
import tempfile

import yaml

deploy = Path("deploy")
cloud_init = (deploy / "cloud-init.yaml").read_text(encoding="utf-8")
assert cloud_init.startswith("#cloud-config\n")
cloud = yaml.safe_load(cloud_init)
assert cloud["swap"] == {"filename": "/swapfile", "size": 2**31, "maxsize": 2**31}
assert cloud["ssh_pwauth"] is False and cloud["disable_root"] is True
assert {"age", "ufw", "fail2ban", "jq", "git"} <= set(cloud["packages"])
written = {f["path"]: f for f in cloud["write_files"]}
sysctl = written["/etc/sysctl.d/60-sva-swap.conf"]["content"]
assert "vm.swappiness = 10" in sysctl
ssh = written["/etc/ssh/sshd_config.d/00-sva-hardening.conf"]["content"]
assert {"PasswordAuthentication no", "KbdInteractiveAuthentication no", "PermitRootLogin no"} <= set(ssh.splitlines())
bootstrap = written["/usr/local/sbin/sva-bootstrap"]["content"]
subprocess.run([sys.argv[1], "-n"], input=bootstrap, text=True, check=True)
for expected in ("docker-compose-plugin", "azure-cli", "ufw allow 22/tcp", "ufw allow 80/tcp",
                 "ufw allow 443/tcp", "/etc/sva", "sva-pull.timer sva-backup.timer sva-cost-guard.timer"):
    assert expected in bootstrap
assert cloud["runcmd"] == [["/usr/local/sbin/sva-bootstrap"]]

rule, = json.loads((deploy / "blob-lifecycle.json").read_text(encoding="utf-8"))["rules"]
assert rule["enabled"] is True and rule["type"] == "Lifecycle"
assert rule["definition"]["filters"] == {"blobTypes": ["blockBlob"], "prefixMatch": ["postgres-backups/"]}
assert rule["definition"]["actions"]["baseBlob"]["delete"]["daysAfterModificationGreaterThan"] == 30
print("PASS cloud-init, bootstrap shell, and blob retention policy")


def unit(name):
    data = ConfigParser(strict=False, interpolation=None)
    with (deploy / "systemd" / name).open(encoding="utf-8") as source:
        data.read_file(source)
    return data


for job in ("pull", "backup", "cost-guard"):
    timer = unit(f"sva-{job}.timer")
    assert timer["Timer"]["Unit"] == f"sva-{job}.service"
    assert timer["Install"]["WantedBy"] == "timers.target"
    service = unit(f"sva-{job}.service")
    assert service["Service"]["Type"] == "oneshot"
    assert service["Service"]["WorkingDirectory"] == "/opt/sva"
assert unit("sva-pull.timer")["Timer"]["OnCalendar"] == "*-*-* *:00/5:00 UTC"
backup_timer = unit("sva-backup.timer")["Timer"]
assert backup_timer["OnCalendar"] == "*-*-* 18:30:00 UTC"
assert backup_timer.getboolean("Persistent")
backup = (deploy / "scripts/backup.sh").read_text(encoding="utf-8")
login = next(line for line in backup.splitlines() if line.startswith("az login --identity "))
assert "--allow-no-subscriptions" in shlex.split(login)
assert unit("sva-cost-guard.timer")["Timer"]["OnUnitActiveSec"] == "1h"
assert unit("sva-backup.service")["Service"]["ExecStart"] == "/opt/sva/deploy/scripts/backup.sh"
assert unit("sva-cost-guard.service")["Service"]["ExecStart"] == "/opt/sva/deploy/scripts/cost-guard.sh"
pull = (deploy / "systemd/sva-pull.service").read_text(encoding="utf-8").splitlines()
assert "ExecStart=/usr/bin/git merge --ff-only FETCH_HEAD" in pull
compose = "ExecStart=/usr/bin/docker compose --env-file /etc/sva/.env -f compose.yaml -f compose.prod.yaml"
assert f"{compose} pull" in pull and any(
    line.startswith(f"{compose} up -d ") and "--remove-orphans" in line for line in pull
)
assert "ExecStart=/usr/bin/docker image prune -f --filter until=24h" in pull

condition = shlex.split(next(line.split("=", 1)[1] for line in pull if line.startswith("ExecCondition=/bin/sh")))
with tempfile.TemporaryDirectory(prefix="sva-pull-condition-") as temporary:
    env_file = Path(temporary) / ".env"
    command = condition[2].replace("/etc/sva/.env", shlex.quote(env_file.as_posix()))
    skipped = subprocess.run([sys.argv[1], "-c", command], capture_output=True, text=True)
    assert skipped.returncode == 1 and "skipping image refresh" in skipped.stdout
    env_file.touch()
    subprocess.run([sys.argv[1], "-c", command], check=True)
print("PASS six systemd units and the pull service's missing-config condition")
PY

scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/bin"

cat > "$scratch/bin/az" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$SVA_MOCK_AZ_CALLS"
case "$*" in
  "login --identity "*) ;;
  "consumption usage list "*)
    if [[ $SVA_MOCK_USAGE == unavailable ]]; then
      exit 1
    fi
    printf '%s\n' "$SVA_MOCK_USAGE"
    ;;
  "vm deallocate "*) ;;
  *) exit 91 ;;
esac
MOCK
chmod +x "$scratch/bin/az"

cat > "$scratch/config.env" <<'ENV'
AZURE_RG=synthetic-group
AZURE_VM_NAME=synthetic-vm
ENV
export PATH="$scratch/bin:$PATH"
[[ $(command -v az) == "$scratch/bin/az" ]]
export SVA_ENV_FILE="$scratch/config.env"
export SVA_MOCK_AZ_CALLS="$scratch/az-calls"

test_cost() {
  local usage=$1 dry_run=$2 expected=$3 output
  : > "$SVA_MOCK_AZ_CALLS"
  output=$(SVA_MOCK_USAGE="$usage" COST_GUARD_DRY_RUN="$dry_run" bash deploy/scripts/cost-guard.sh 2>&1)
  if [[ $output != *"$expected"* ]]; then
    printf 'FAIL mocked cost guard: %s\n' "$output" >&2
    exit 1
  fi
  if [[ $expected == *"requested deallocation"* ]]; then
    grep -q '^vm deallocate -g synthetic-group -n synthetic-vm --no-wait ' "$SVA_MOCK_AZ_CALLS"
  elif grep -q '^vm deallocate ' "$SVA_MOCK_AZ_CALLS"; then
    printf 'FAIL the cost guard attempted an unexpected deallocation\n' >&2
    exit 1
  fi
  printf 'PASS %s\n' "$output"
}

test_cost '[{"pretaxCost":69.99,"currency":"USD"}]' true 'USD 69.99 is below USD 70'
test_cost '[{"pretaxCost":"35.00"},{"pretaxCost":35.01}]' true 'dry run, would deallocate at USD 70.01'
test_cost '[{"pretaxCost":70}]' false 'requested deallocation at USD 70'
test_cost '[{"pretaxCost":69.84},{"pretaxCost":0.16}]' true 'dry run, would deallocate at USD 70'
test_cost 'None' false 'USD 0 is below USD 70'
test_cost '[]' false 'USD 0 is below USD 70'
test_cost 'unavailable' false 'usage data is temporarily unavailable'
test_cost '[{"pretaxCost":100,"currency":"INR"}]' false 'does not contain a valid USD total'
