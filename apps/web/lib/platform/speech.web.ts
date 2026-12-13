import type { LocaleCode } from "@/lib/db/profiles";
import { browserPackDeps, checkPack, type PackDeps } from "@/lib/voice/packs";
import {
  audioReply, transcriptReply, webSpeechBinding, workerReply, type SpeechPort, type SpeechTask,
} from "@/lib/voice/speechWorker";
import { assertUtterance, SpeechUnavailable, type LocalSpeech, type SpeechKind, type SpeechReadiness } from "./speech";

const failed = () => new SpeechUnavailable({ state: "error", reason: "worker_failed" });
const aborted = () => new DOMException("Aborted", "AbortError");

export function createWebSpeech(deps?: PackDeps): LocalSpeech {
  let active = false;
  let nextId = 0;

  async function readiness(locale: LocaleCode, kind: SpeechKind): Promise<SpeechReadiness> {
    const binding = webSpeechBinding(locale, kind);
    if (!binding) return { state: "missing", reason: "not_installed" };
    try {
      const storage = deps ?? browserPackDeps();
      if (!storage) return { state: "missing", reason: "unsupported_device" };
      const state = await checkPack(storage, binding.manifest);
      if (state === "ok") return { state: "ready", engine: binding.engine, version: binding.manifest.version };
      return { state: "missing", reason: state === "corrupt" ? "corrupt" : "not_installed" };
    } catch {
      return { state: "error", reason: "storage_unavailable" };
    }
  }

  // Serialize even the asynchronous cache check. Abort must also work before a
  // worker exists; a late cache result must never send the cancelled request.
  function run(task: SpeechTask, signal: AbortSignal): Promise<unknown> {
    if (signal.aborted) return Promise.reject(aborted());
    if (active) return Promise.reject(new SpeechUnavailable({ state: "error", reason: "busy" }));
    active = true;
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      let worker: SpeechPort | undefined;
      let settled = false;
      function stop() {
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
        if (worker) {
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
          worker.terminate();
        }
        active = false;
      }
      function fail(error: Error) {
        if (settled) return;
        stop();
        reject(error);
      }
      const cancel = () => fail(aborted());
      const timer = setTimeout(() => fail(failed()), 60_000);
      signal.addEventListener("abort", cancel, { once: true });
      const kind = task.op === "transcribe" ? "stt" : "tts";
      void readiness(task.locale, kind).then((state) => {
        if (settled) return;
        if (state.state !== "ready") return fail(new SpeechUnavailable(state));
        const binding = webSpeechBinding(task.locale, kind);
        if (!binding || binding.manifest.version !== state.version) return fail(failed());
        worker = binding.open();
        worker.onerror = worker.onmessageerror = () => fail(failed());
        worker.onmessage = ({ data }: MessageEvent<unknown>) => {
          if (settled) return;
          const reply = workerReply.safeParse(data);
          if (!reply.success || reply.data.id !== id || !reply.data.ok) return fail(failed());
          stop();
          resolve(reply.data.result);
        };
        worker.postMessage({ id, ...task });
      }).catch(() => fail(failed()));
    });
  }

  return {
    processingPlace: "device",
    readiness,
    async transcribe(pcm, locale, signal) {
      if (signal.aborted) throw aborted();
      assertUtterance(pcm);
      const durationMs = Math.ceil(pcm.length / 16);
      const result = transcriptReply.safeParse(await run({ op: "transcribe", locale, payload: pcm.slice() }, signal));
      if (!result.success || result.data.locale !== locale || result.data.words.some((w, i, words) =>
        w.startMs > w.endMs || w.endMs > durationMs || (i > 0 && w.startMs < words[i - 1].startMs))) throw failed();
      return result.data;
    },
    async synthesize(text, locale, signal) {
      if (signal.aborted) throw aborted();
      if (!text.trim() || text.length > 1000 || [...text].length > 500) throw new RangeError("Invalid speech length.");
      const result = audioReply.safeParse(await run({ op: "synthesize", locale, payload: text }, signal));
      if (!result.success) throw failed();
      const header = new DataView(await result.data.slice(0, 12).arrayBuffer());
      if (signal.aborted) throw aborted();
      if (header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57415645) throw failed();
      return result.data;
    },
  };
}
