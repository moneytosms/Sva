// The stateless processing service is the only caller of providers; this asks it to probe a route.
import { ProviderProbeCode, ProviderProbeResponse } from "@sva/contracts";
import { z } from "zod";

// The probe itself waits up to 5 s for the catalogue, then the route's own timeout.
export const PROBE_OVERHEAD_MS = 10_000;

const Reply = z.object({
  ok: z.boolean(),
  latencyMs: z.number().int().min(0),
  code: z.string(),
});

// The processing service's codes that the contract names differently.
const RENAMED: Record<string, z.infer<typeof ProviderProbeCode>> = {
  provider_timeout: "timeout",
  external_disabled: "policy_blocked",
};

type Result = z.infer<typeof ProviderProbeResponse>;

const failed = (code: Result["code"]): Result => ({
  ok: false,
  latencyMs: null,
  code,
});

export async function probeRoute(
  origin: string,
  token: string,
  ask: { routeId: string; version: number },
  timeoutMs: number,
): Promise<Result> {
  try {
    const response = await fetch(new URL("/v1/routes/probe", origin), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(ask),
    });
    if (!response.ok) return failed("provider_error");
    const reply = Reply.safeParse(await response.json());
    if (!reply.success) return failed("provider_error");
    const known = ProviderProbeCode.safeParse(reply.data.code);
    const code = known.success
      ? known.data
      : (RENAMED[reply.data.code] ?? "provider_error");
    return {
      ok: reply.data.ok && code === "ok",
      latencyMs: reply.data.latencyMs,
      code,
    };
  } catch (error) {
    const late = error instanceof Error && error.name === "TimeoutError";
    return failed(late ? "timeout" : "provider_error");
  }
}
