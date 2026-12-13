// Reads the displayed medication proposal aloud (#18). Audio only: this module
// has no repository, no verification state and no write path, so playback can
// never change a record or tick a check. Each play is tied to the readback key
// and the session. An edit (`sync` with a new key), Stop, or a session change
// stops playback and drops late responses; the caption is kept but marked stale.
import { Capabilities } from "@sva/contracts";
import { type Grant, stillValid } from "@/lib/consent/grants";
import type { MessageKey } from "@/lib/i18n/messages";
import { loadLocale } from "@/lib/i18n/locales";
import { createT, toShort } from "@/lib/i18n/t";
import type { MedicationProposal } from "@/lib/plan/medication";
import { type Readback, readback, type ReadbackLocale, tooLong } from "@/lib/plan/readback";
import { pendingProcessingMode } from "@/lib/processing/mode";
import { apiUrl } from "@/lib/platform/api";
import type { Session } from "@/lib/session/session";
import { cloudGrant, cloudSpeechHeaders } from "./cloudSpeech";
import { type PlayerDeps, type PlayerState, SpeechPlayer, type Voice } from "./player";

export type ReadAloudView = {
  state: PlayerState;
  // Exactly the text and locale sent to /api/speak.
  caption: Readback | null;
  stale: boolean;
  note: string;
  message: string;
  voice: Voice | null;
};

export type Guard = <T>(s: Session, work: Promise<T>) => Promise<T>;
export type ReadAloudDeps = Pick<PlayerDeps, "fetch" | "createAudio" | "createUrl" | "revokeUrl"> & {
  onView: (v: ReadAloudView) => void;
};

export const IDLE: ReadAloudView = { state: "idle", caption: null, stale: false, note: "", message: "", voice: null };

const NAMES: Record<ReadbackLocale, MessageKey> = { "en-IN": "ayu.readaloud.lang.en", "ml-IN": "ayu.readaloud.lang.ml", "hi-IN": "ayu.readaloud.lang.hi" };

export class ReadAloud {
  private readonly player: SpeechPlayer;
  private view: ReadAloudView = IDLE;
  private token = 0;
  private ctl: AbortController | null = null;
  private key: string | null = null;
  // The playback grant and profile of the current play; every speak request is checked against them.
  private grant: Grant | null = null;
  private profileId: string | null = null;

  constructor(private readonly d: ReadAloudDeps) {
    this.player = new SpeechPlayer({
      ...d,
      fetch: (input, init) => this.send(input, init),
      speechHeaders: () => cloudSpeechHeaders(this.profileId),
      preferDeviceVoice: true,
      onVoice: (voice) => this.set({ voice }),
      onState: (state, message) => this.set({ state, message: message ?? "" }),
    });
  }

  // A request carrying consent goes out, and its reply is used, only while its grant stands.
  private async send(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const grant = new Headers(init?.headers).has("X-Sva-External-Consent") ? this.grant : null;
    const check = () => {
      if (!grant || stillValid(grant)) return;
      this.stop();
      throw new DOMException("consent withdrawn", "AbortError");
    };
    check();
    const r = await this.d.fetch(input, init);
    check();
    return r;
  }

  current(): ReadAloudView {
    return this.view;
  }

  async play(p: MedicationProposal, locale: ReadbackLocale, revision: number, session: Session, guard: Guard): Promise<void> {
    this.halt();
    const token = ++this.token;
    const ctl = new AbortController();
    this.ctl = ctl;
    const signal = AbortSignal.any([session.signal, ctl.signal]);
    await loadLocale(toShort(locale)).catch(() => undefined); // English fallback when the chunk cannot load offline
    if (token !== this.token || signal.aborted) return;
    const want = readback(p, locale, revision);
    this.key = want.key;
    const t = createT(locale);
    this.set({ state: "loading", caption: null, stale: false, note: "", message: "", voice: null });
    let voices: readonly string[] | null;
    try {
      voices = await guard(session, this.voices(signal));
    } catch {
      return;
    }
    if (token !== this.token || signal.aborted) return;
    if (voices && voices.length === 0) return this.set({ state: "error", caption: want, message: t("ayu.readaloud.noVoice") });
    const english = voices !== null && locale !== "en-IN" && !voices.includes(locale) && voices.includes("en-IN");
    const said = english ? readback(p, "en-IN", revision) : want;
    const note = english ? t("ayu.readaloud.fallback", { language: t(NAMES[locale]) }) : "";
    if (tooLong(said)) return this.set({ state: "error", caption: said, note, message: t("ayu.readaloud.tooLong") });
    this.set({ caption: said, note });
    this.profileId = session.profileId;
    this.grant = cloudGrant(session.profileId, "playback");
    await this.player.speak(said.text, said.locale, signal);
  }

  private async voices(signal: AbortSignal): Promise<readonly string[] | null> {
    try {
      const pending = pendingProcessingMode();
      if (pending) await pending;
      signal?.throwIfAborted();
      const r = await this.d.fetch(apiUrl("/api/capabilities"), { signal, cache: "no-store" });
      const c = Capabilities.safeParse(await r.json());
      return c.success ? c.data.tts.locales : null;
    } catch {
      return null;
    }
  }

  // Called with the key of what is displayed now; any difference stops playback.
  sync(key: string): void {
    if (this.key === null || this.key === key) return;
    this.halt();
    this.set({ state: "idle", stale: this.view.caption !== null, message: "" });
  }

  // Profile switch, session cancel or unmount.
  reset(): void {
    this.halt();
    this.set({ state: "idle", stale: this.view.caption !== null, message: "" });
  }

  stop(): void {
    this.token++;
    this.ctl?.abort();
    this.ctl = null;
    this.player.stop();
    this.set({ state: "idle", message: "" });
  }

  resume(): Promise<void> {
    return this.player.resume();
  }

  private halt(): void {
    this.token++;
    this.ctl?.abort();
    this.ctl = null;
    this.key = null;
    this.player.stop();
  }

  private set(patch: Partial<ReadAloudView>): void {
    this.view = { ...this.view, ...patch };
    this.d.onView(this.view);
  }
}
