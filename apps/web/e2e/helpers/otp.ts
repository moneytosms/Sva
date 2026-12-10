import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// The server's dev mailer prints "[dev mailer] sign-in code for <email>: <code>". E2E_OTP_LOG_CMD
// (a shell command printing the server log) overrides `docker compose logs server`.
async function serverLog(): Promise<string> {
  const custom = process.env.E2E_OTP_LOG_CMD;
  const { stdout } = custom
    ? await run("sh", ["-c", custom], { maxBuffer: 16 * 1024 * 1024 })
    : await run("docker", ["compose", "logs", "--no-log-prefix", "server"], { maxBuffer: 16 * 1024 * 1024 });
  return stdout;
}

function codesFor(log: string, email: string): string[] {
  const escaped = email.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...log.matchAll(new RegExp(`sign-in code for ${escaped}: (\\d{6})`, "g"))].map((m) => m[1]);
}

// Count of codes already logged for the email; take it before asking for a new code.
export async function countCodes(email: string): Promise<number> {
  return codesFor(await serverLog(), email).length;
}

// Polls until a code newer than the first `seen` appears, then returns the newest.
export async function latestCode(email: string, seen: number, timeoutMs = 20_000): Promise<string> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const codes = codesFor(await serverLog(), email);
    if (codes.length > seen) return codes[codes.length - 1];
    if (Date.now() > end) throw new Error(`no sign-in code logged for ${email}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}
