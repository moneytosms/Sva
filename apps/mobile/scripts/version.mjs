// Maps a release tag to Android versionName/versionCode (monotonic with semver).
import { pathToFileURL } from "node:url";

export function parseTag(tag) {
  const m = /^v(0|[1-9]\d?)\.(0|[1-9]\d?)\.(0|[1-9]\d?)$/.exec(tag ?? "");
  if (!m) throw new Error(`tag must be vMAJOR.MINOR.PATCH with each part below 100 and no leading zeros, got "${tag}"`);
  const [major, minor, patch] = m.slice(1).map(Number);
  // Android rejects versionCode 0.
  if (major + minor + patch === 0) throw new Error("v0.0.0 gives versionCode 0, which Android rejects");
  return { versionName: `${major}.${minor}.${patch}`, versionCode: major * 10000 + minor * 100 + patch };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const { versionName, versionCode } = parseTag(process.argv[2]);
    console.log(`versionName=${versionName}\nversionCode=${versionCode}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
