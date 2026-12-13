// Dev-only OpenAI-compatible chat endpoint backed by the agy CLI.
// Never deploy: prompts go through a personal account. Node stdlib only.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.PORT ?? 8787);
const MODEL = process.env.AGY_MODEL ?? "gemini-4-hydrogen-low";
// Empty cwd so agy has no project files to read or edit.
const CWD = mkdtempSync(join(tmpdir(), "agy-proxy-"));
const cache = new Map();

const SCHEMA = JSON.stringify({
  type: "object",
  properties: {
    type: { type: "string", enum: ["reply", "tool_call"] },
    content: { type: "string" },
    name: { type: "string" },
    arguments: { type: "object" },
  },
  required: ["type"],
});

function buildPrompt(messages, tools) {
  const lines = [
    "You are the model behind a chat API. Do not use any of your own tools, do not read or edit files.",
    'Answer with JSON only: {"type":"reply","content":"..."} to reply in text, or',
    '{"type":"tool_call","name":"<tool name>","arguments":{...}} to call exactly one of the tools listed below.',
    "Call a tool when the user asks for data a tool provides and no tool result for it is in the transcript yet.",
    "",
    "Tools (OpenAI function format):",
    JSON.stringify(tools ?? []),
    "",
    "Transcript:",
  ];
  for (const m of messages ?? []) {
    if (m.role === "tool") lines.push(`TOOL RESULT (${m.tool_call_id ?? ""}): ${m.content ?? ""}`);
    else if (m.role === "assistant" && m.tool_calls?.length)
      lines.push(`ASSISTANT CALLED: ${JSON.stringify(m.tool_calls.map((c) => c.function))}`);
    else lines.push(`${String(m.role).toUpperCase()}: ${typeof m.content === "string" ? m.content : JSON.stringify(m.content)}`);
  }
  return lines.join("\n");
}

function runAgy(prompt) {
  const args = ["--model", MODEL, "--output-format", "json", "--json-schema", SCHEMA,
    "--disable-slash-commands", "--sandbox", "--print-timeout", "20s", "-p", prompt];
  return new Promise((resolve, reject) => {
    execFile("agy", args, { cwd: CWD, timeout: 30_000, maxBuffer: 4 << 20 }, (err, stdout) => {
      if (err) return reject(new Error(`agy exit ${err.code ?? "?"}`));
      try {
        const out = JSON.parse(stdout).structured_output;
        if (!out || typeof out.type !== "string") throw new Error("no structured_output");
        resolve(out);
      } catch (e) {
        reject(e);
      }
    });
  });
}

// After a tool result the model sometimes nests its whole JSON answer inside content.
function unwrap(content) {
  try {
    const inner = JSON.parse(content);
    if (inner && inner.type === "reply" && typeof inner.content === "string") return inner.content;
  } catch {}
  return content;
}

function toCompletion(out) {
  const message =
    out.type === "tool_call" && out.name
      ? { role: "assistant", content: null, tool_calls: [{ id: `call_${randomUUID()}`, type: "function",
          function: { name: out.name, arguments: JSON.stringify(out.arguments ?? {}) } }] }
      : { role: "assistant", content: unwrap(out.content ?? "") };
  return {
    id: `chatcmpl-${randomUUID()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: MODEL,
    choices: [{ index: 0, message, finish_reason: message.tool_calls ? "tool_calls" : "stop" }],
  };
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const t0 = Date.now();
  res.on("finish", () => console.log(`${req.method} ${res.statusCode} ${Date.now() - t0}ms`));
  if (req.method === "GET" && req.url === "/v1/models")
    return send(res, 200, { object: "list", data: [{ id: MODEL, object: "model", owned_by: "agy" }] });
  if (req.method !== "POST" || req.url !== "/v1/chat/completions") return send(res, 404, { error: { message: "not found" } });
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", async () => {
    const key = createHash("sha256").update(raw).digest("hex");
    if (cache.has(key)) return send(res, 200, cache.get(key));
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return send(res, 400, { error: { message: "invalid json" } });
    }
    try {
      const completion = toCompletion(await runAgy(buildPrompt(body.messages, body.tools)));
      cache.set(key, completion);
      send(res, 200, completion);
    } catch {
      send(res, 502, { error: { message: "agy failed" } });
    }
  });
}).listen(PORT, "127.0.0.1", () => console.log(`agy-proxy on http://127.0.0.1:${PORT}/v1 (dev only)`));
