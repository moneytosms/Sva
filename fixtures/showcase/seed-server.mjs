/**
 * Entry point for a disposable local rehearsal database. Validate all inputs
 * before loading the TypeScript implementation or creating a DB client.
 */
import { pathToFileURL } from "node:url";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "db"]);
const REHEARSAL_DATABASE = /^\/sva_showcase(?:_[a-z0-9]+)*$/;

export function rehearsalTarget(args, env) {
  const validArgs = args.length === 1 && args[0] === "--confirm-rehearsal";
  const check = args.length === 2 && args[0] === "--confirm-rehearsal" && args[1] === "--check";
  if (!(validArgs || check) || !["development", "test"].includes(env.NODE_ENV)) return null;
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (!["postgresql:", "postgres:"].includes(url.protocol) || !LOCAL_HOSTS.has(url.hostname) ||
        !REHEARSAL_DATABASE.test(url.pathname) || url.search || url.hash) {
      return null;
    }
    return { url: url.href, check };
  } catch {
    return null;
  }
}

async function main() {
  const target = rehearsalTarget(process.argv.slice(2), process.env);
  if (!target) {
    process.stderr.write(
      "Showcase seed refused. Use --confirm-rehearsal, NODE_ENV=development or test, " +
      "and a local PostgreSQL database named sva_showcase (optional _suffix).\n",
    );
    process.exitCode = 1;
    return;
  }
  if (target.check) {
    process.stdout.write("Local rehearsal target accepted. No database was contacted.\n");
    return;
  }
  try {
    const { seedServerRehearsal } = await import("./seed-server-data.ts");
    await seedServerRehearsal(target.url);
    process.stdout.write("Synthetic rehearsal accounts and permissions are ready. See docs/demo.md.\n");
  } catch {
    // Driver errors can include the connection string or other deployment details.
    process.stderr.write("Rehearsal seed failed. Check that the server dependencies and local database migrations are ready.\n");
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
