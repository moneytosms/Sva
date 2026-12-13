# apps/web/lib/agent

Client half of the voice agent: one turn loop, a tool registry and the core tools. Plain data in, events out; no JSX.

## Boundaries

- Tools run in the browser against the local domain layer. The model only proposes calls; `/api/agent/turn` never sees more than the conversation and each tool's `forModel` JSON.
- Keep `forModel` minimal: no note, symptom, reading or transcript text unless the tool exists to read it.
- A write tool awaits `ctx.confirm` and writes only through `ctx.commit`. Register it with `{ write: true }` so cached reads are dropped.
- `fastPath` runs before any request: urgent, registered rules, core phrases, existing Ayu rules. Phrases are matched after `normalizeCommand` ("I'm" is "i m").
- Consent (`consent.ts`) is memory only and per profile. The UI shows the notice before `grantAgentConsent`.

## Plugging in

`registerTool(name, handler, { write })` and `registerFastPath(rule)`; additions live in `extra/`, imported by `index.ts`.

## Test

`cd apps/web && npx vitest run lib/agent`
