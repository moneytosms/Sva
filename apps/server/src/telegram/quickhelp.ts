import { careLinks, inboxRelay, subjects, telegramLinks, user, type Db } from "@sva/db";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { InputFile, type Bot, type CommandContext, type Context } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import { audit } from "../audit";
import type { AuthUser } from "../auth/middleware";
import { can } from "../authz/can";
import { createSpeechClient, SpeechUnavailable, VOICE_MAX_BYTES, VOICE_MAX_SECONDS, type SpeechLocale } from "../clients/speech";
import { createGuidesClient } from "../clients/guides";
import { toLocale } from "../notify/types";
import { getLatestSummaryForSubject, STALE_MS, type Summary } from "../services/summary";
import { createUpdateDedupe } from "./dedupe";
import { isUrgentText } from "./urgent";

type Keyboard = InlineKeyboardButton[][];
type Reply = (text: string, keyboard?: Keyboard) => Promise<void>;
type Sender = { telegramId: bigint; chatId: bigint };
type Message = { text: string } | { voice: { fileId: string; duration: number; bytes?: number } };
type RelayBody = { kind: "text" | "voice_transcript"; body: string; locale: SpeechLocale };
type Snapshot = { payload: Summary; publishedAt: string };
type Subject = { id: string; name: string; own: boolean; adherence: boolean };
export type QuickHelpIdentity = { id: string; locale: SpeechLocale; link?: string; spokenAt?: string | null };
export const PENDING_TTL_MS = 60_000;
export const RELAY_TTL_MS = 72 * 60 * 60_000;
const MAX_PENDING = 200;
const MAX_TEXT = 500;

export type QuickHelpDeps = {
  appOrigin: string;
  now?: () => Date;
  identity(sender: Sender): Promise<QuickHelpIdentity | null>;
  subjects(identity: QuickHelpIdentity): Promise<Subject[]>;
  summary(identity: QuickHelpIdentity, subjectId: string, now: Date): Promise<Snapshot | null>;
  enqueue(sender: Sender, identity: QuickHelpIdentity, id: string, note: RelayBody, now: Date): Promise<boolean>;
  download(fileId: string): Promise<Uint8Array>;
  guides?: ReturnType<typeof createGuidesClient>;
  setVoice?(sender: Sender, identity: QuickHelpIdentity, enabled: boolean): Promise<boolean>;
  sendVoice?(sender: Sender, audio: Uint8Array, caption: string, keyboard?: Keyboard): Promise<void>;
  speech: { speak?(text: string, locale: SpeechLocale): Promise<Uint8Array>; classify(text: string, locale: SpeechLocale): Promise<{ intent: string }>; transcribe(bytes: Uint8Array, mime: string, locale: SpeechLocale): Promise<string> };
};

const words = {
  "en-IN": {
    disclosure: "Sva server speech (Piper or eSpeak) will read replies aloud. Telegram receives the audio and text. No external voice service is used. Send /voice off to stop.",
    confirm: "Turn on spoken replies",
    voiceOn: "Spoken replies are on. Send /voice off to stop.",
    voiceOff: "Spoken replies are off. Send /voice on to turn them on.",
    voiceRetry: "Send /voice on to enable spoken replies or /voice off to stop.",
    open: "Open Sva",
    unsupported: "Open Sva to do that.",
    urgent: "This may be an emergency. Seek emergency medical help now. In India, call 112.",
    family: "Or hold the SOS button in Sva to alert your family.",
    choose: "Whose summary? Reply with a name.",
    missing: (name: string) => `I do not see a person called ${name} shared with you.`,
    noSummary: "No summary shared yet.",
    noDoses: "No dose reports are shared for this profile.",
    counts: (taken: number, total: number, day: string) => `${taken} of ${total} doses reported taken (${day}).`,
    next: (time: string) => `${time}: not reported yet.`,
    reported: (time: string) => `${time}: reported taken.`,
    skipped: (time: string) => `${time}: reported skipped.`,
    updated: (time: string) => `Updated ${time}.`,
    stale: "This summary is more than 24 hours old.",
    add: "Add to my Sva inbox",
    saved: "Saved. Your phone adds it to Inbox the next time you open it. It stays on the Sva server until then (up to 3 days).",
    expired: "Send it again and press the button.",
    length: "Voice note too long. Try under 30 seconds.",
    unsupportedVoice: "I could not read that voice note. Try a Telegram voice note or type your message.",
    busy: "Voice is busy. Try again in a minute.",
    unavailable: "Voice is unavailable right now. Try again later or type your message.",
  },
  "ml-IN": {
    // needs native review
    disclosure: "Sva സെർവറിലെ Piper അല്ലെങ്കിൽ eSpeak മറുപടികൾ വായിക്കും. ശബ്ദവും എഴുത്തും Telegram സ്വീകരിക്കും. പുറത്തെ ശബ്ദ സേവനം ഉപയോഗിക്കില്ല. നിർത്താൻ /voice off അയയ്ക്കുക.",
    confirm: "ശബ്ദ മറുപടികൾ തുടങ്ങുക",
    voiceOn: "ശബ്ദ മറുപടികൾ തുടങ്ങി. നിർത്താൻ /voice off അയയ്ക്കുക.",
    voiceOff: "ശബ്ദ മറുപടികൾ നിർത്തി. തുടങ്ങാൻ /voice on അയയ്ക്കുക.",
    voiceRetry: "ശബ്ദ മറുപടികൾ തുടങ്ങാൻ /voice on, നിർത്താൻ /voice off അയയ്ക്കുക.",
    open: "Sva തുറക്കുക",
    unsupported: "ഇത് ചെയ്യാൻ Sva തുറക്കുക.",
    urgent: "ഇത് അടിയന്തര സാഹചര്യമായിരിക്കാം. ഉടൻ വൈദ്യസഹായം തേടുക. ഇന്ത്യയിൽ 112 എന്ന നമ്പറിൽ വിളിക്കുക.",
    family: "കുടുംബത്തെ അറിയിക്കാൻ Sva-യിലെ SOS ബട്ടൺ അമർത്തിപ്പിടിക്കുക.",
    choose: "ആരുടെ സംഗ്രഹം? പേര് മറുപടിയായി അയക്കുക.",
    missing: (name: string) => `${name} എന്ന പേരിലുള്ള ആരുടെയും സംഗ്രഹം നിങ്ങളുമായി പങ്കിട്ടിട്ടില്ല.`,
    noSummary: "സംഗ്രഹം ഇതുവരെ പങ്കിട്ടിട്ടില്ല.",
    noDoses: "ഈ പ്രൊഫൈലിന്റെ ഡോസ് റിപ്പോർട്ടുകൾ പങ്കിട്ടിട്ടില്ല.",
    counts: (taken: number, total: number, day: string) => `${day} തീയതിയിൽ ${total} ഡോസിൽ ${taken} എടുത്തതായി റിപ്പോർട്ട് ചെയ്തു.`,
    next: (time: string) => `${time}: ഇതുവരെ റിപ്പോർട്ട് ചെയ്തിട്ടില്ല.`,
    reported: (time: string) => `${time}: എടുത്തതായി റിപ്പോർട്ട് ചെയ്തു.`,
    skipped: (time: string) => `${time}: ഒഴിവാക്കിയതായി റിപ്പോർട്ട് ചെയ്തു.`,
    updated: (time: string) => `പുതുക്കിയത് ${time}.`,
    stale: "ഈ സംഗ്രഹം 24 മണിക്കൂറിലേറെ പഴയതാണ്.",
    add: "എന്റെ Sva ഇൻബോക്സിലേക്ക് ചേർക്കുക",
    saved: "സേവ് ചെയ്തു. അടുത്ത തവണ ഇൻബോക്സ് തുറക്കുമ്പോൾ ഫോണിൽ ചേർക്കും. അതുവരെ പരമാവധി 3 ദിവസം Sva സെർവറിൽ സൂക്ഷിക്കും.",
    expired: "വീണ്ടും അയച്ച് ബട്ടൺ അമർത്തുക.",
    length: "വോയ്‌സ് നോട്ട് ദൈർഘ്യമേറിയതാണ്. 30 സെക്കൻഡിൽ താഴെ ശ്രമിക്കുക.",
    unsupportedVoice: "ഈ വോയ്‌സ് നോട്ട് വായിക്കാനായില്ല. Telegram വോയ്‌സ് നോട്ട് അയക്കുക അല്ലെങ്കിൽ സന്ദേശം ടൈപ്പ് ചെയ്യുക.",
    busy: "വോയ്‌സ് സേവനം തിരക്കിലാണ്. ഒരു മിനിറ്റിനുശേഷം വീണ്ടും ശ്രമിക്കുക.",
    unavailable: "വോയ്‌സ് സേവനം ഇപ്പോൾ ലഭ്യമല്ല. പിന്നീട് ശ്രമിക്കുക അല്ലെങ്കിൽ സന്ദേശം ടൈപ്പ് ചെയ്യുക.",
  },
  "hi-IN": {
    // needs native review
    disclosure: "Sva सर्वर पर Piper या eSpeak जवाब पढ़ेगा। Telegram को आवाज़ और टेक्स्ट दोनों मिलेंगे। किसी बाहरी आवाज़ सेवा का उपयोग नहीं होगा। रोकने के लिए /voice off भेजें।",
    confirm: "आवाज़ में जवाब चालू करें",
    voiceOn: "आवाज़ में जवाब चालू हैं। रोकने के लिए /voice off भेजें।",
    voiceOff: "आवाज़ में जवाब बंद हैं। चालू करने के लिए /voice on भेजें।",
    voiceRetry: "आवाज़ में जवाब चालू करने के लिए /voice on या रोकने के लिए /voice off भेजें।",
    open: "Sva खोलें",
    unsupported: "इसके लिए Sva खोलें।",
    urgent: "यह आपातकालीन स्थिति हो सकती है। तुरंत चिकित्सा सहायता लें। भारत में 112 पर कॉल करें।",
    family: "परिवार को सूचना देने के लिए Sva में SOS बटन दबाकर रखें।",
    choose: "किसका सारांश चाहिए? नाम लिखकर भेजें।",
    missing: (name: string) => `${name} नाम के किसी व्यक्ति का सारांश आपके साथ साझा नहीं है।`,
    noSummary: "अभी कोई सारांश साझा नहीं किया गया है।",
    noDoses: "इस प्रोफ़ाइल की खुराक रिपोर्ट साझा नहीं है।",
    counts: (taken: number, total: number, day: string) => `${day} को ${total} में से ${taken} खुराक लेने की रिपोर्ट है।`,
    next: (time: string) => `${time} की रिपोर्ट अभी नहीं आई है।`,
    reported: (time: string) => `${time} की खुराक लेने की रिपोर्ट है।`,
    skipped: (time: string) => `${time} की खुराक छोड़ने की रिपोर्ट है।`,
    updated: (time: string) => `अपडेट ${time}।`,
    stale: "यह सारांश 24 घंटे से अधिक पुराना है।",
    add: "मेरे Sva इनबॉक्स में जोड़ें",
    saved: "सहेज लिया। अगली बार इनबॉक्स खोलने पर फ़ोन इसे जोड़ देगा। तब तक यह Sva सर्वर पर अधिकतम 3 दिन रहेगा।",
    expired: "फिर से भेजें और बटन दबाएँ।",
    length: "वॉइस नोट बहुत लंबा है। 30 सेकंड से कम का नोट भेजें।",
    unsupportedVoice: "यह वॉइस नोट पढ़ा नहीं जा सका। Telegram वॉइस नोट भेजें या संदेश लिखें।",
    busy: "वॉइस सेवा व्यस्त है। एक मिनट बाद फिर कोशिश करें।",
    unavailable: "वॉइस सेवा अभी उपलब्ध नहीं है। बाद में कोशिश करें या संदेश लिखें।",
  },
} as const;

type Entry = {
  sender: Sender;
  userId: string;
  note: RelayBody;
  choices: Subject[];
  expiresAt: number;
  expiry: ReturnType<typeof setTimeout>;
};

function normalized(text: string) {
  return text.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}

const writeRequest = /\b(?:change|stop|skip|mark|double|increase|decrease|remind|snooze|(?:set|create|add) (?:a |an |my )?reminder)\b|ഡോസ് കൂട്ട|ഡോസ് കുറ|മരുന്ന് നിർത്ത|റിമൈൻഡർ|dose kootta|marunnu nirth|खुराक बढ़ा|खुराक कम|डोज बढ़ा|दवा बंद|दो गोली|रिमाइंडर|याद दिला|dawa band|dava band|do goli/iu;

function nameInText(text: string, name: string) {
  const literal = normalized(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Boolean(literal && new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{Nd}])${literal}(?=$|[^\\p{L}\\p{M}\\p{Nd}])`, "u").test(normalized(text)));
}

// Narrow read-only form for a named caregiver question which the shared intent rules do not cover.
function namedDoseQuestion(text: string): string | null {
  const m = /^did\s+([\p{L}\p{M}][\p{L}\p{M} .'-]{0,59}?)\s+take\s+(?:(?:his|her|their|the)\s+)?(?:(?:morning|afternoon|evening|night)\s+)?(?:dose|medicine|medication|tablet)s?(?:\s+today)?\s*[?।]?$/iu.exec(text.trim());
  return m?.[1]?.trim() ?? null;
}

const nextDoseQuestion = /^(?:what(?: is|'s) my next (?:dose|medicine)|when is my next dose|അടുത്ത ഡോസ് എപ്പോഴാണ്|मेरी अगली खुराक कब है)\s*[?।]?$/iu;

function urlButton(locale: SpeechLocale, origin: string, urgent = false): InlineKeyboardButton | null {
  try {
    const url = new URL(urgent ? "/#sos" : "/", origin);
    return url.protocol === "https:" && url.hostname !== "localhost" ? { text: words[locale].open, url: url.href } : null;
  } catch {
    return null;
  }
}

const slotRanges = [
  { hint: /\bmorning\b|രാവിലെ|सुबह/iu, start: "00:00", end: "12:00" },
  { hint: /\bafternoon\b|ഉച്ചയ്ക്ക്|दोपहर/iu, start: "12:00", end: "17:00" },
  { hint: /\bevening\b|വൈകുന്നേരം|शाम/iu, start: "17:00", end: "21:00" },
  { hint: /\bnight\b|രാത്രി|रात/iu, start: "21:00", end: "24:00" },
] as const;

export function answerFromSummary(subject: Subject, snapshot: Snapshot | null, locale: SpeechLocale, now: Date, query = ""): string {
  const t = words[locale];
  if (!snapshot) return `${subject.name}: ${t.noSummary}`;
  if (!subject.adherence || snapshot.payload.doses.length === 0) return `${subject.name}: ${t.noDoses}`;
  const { doses, localDate, timezone } = snapshot.payload;
  const taken = doses.filter((dose) => dose.status === "taken").length;
  const sorted = [...doses].sort((a, b) => a.slotTime.localeCompare(b.slotTime));
  const range = slotRanges.find(({ hint }) => hint.test(query));
  const slots = range
    ? sorted.filter((dose) => dose.slotTime >= range.start && dose.slotTime < range.end).slice(0, 4)
    : sorted.filter((dose) => ["due", "not_reported", "upcoming"].includes(dose.status)).slice(0, 1);
  const published = new Date(snapshot.publishedAt);
  const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: timezone });
  const answer = [`${subject.name}: ${t.counts(taken, doses.length, localDate)}`];
  const stale = now.getTime() - published.getTime() > STALE_MS;
  if (!stale) {
    const clock = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    for (const dose of slots) {
      const slotTime = clock.format(new Date(`2000-01-01T${dose.slotTime}:00Z`));
      const status = dose.status === "taken" ? t.reported : dose.status === "skipped" ? t.skipped : t.next;
      answer.push(status(slotTime));
    }
  }
  answer.push(t.updated(time.format(published)));
  if (stale) answer.push(t.stale);
  return answer.join(" ");
}

const choiceAction = /^v1:summary:([0-9a-f-]{36}):(\d{1,2})$/u;
const inboxAction = /^v1:inbox:([0-9a-f-]{36})$/u;
const sameSender = (a: Sender, b: Sender) => a.telegramId === b.telegramId && a.chatId === b.chatId;

export function createQuickHelp(deps: QuickHelpDeps) {
  const now = deps.now ?? (() => new Date());
  const pending = new Map<string, Entry>();

  // A confirmation is private to one account, recipient and link generation.
  // Only one challenge per recipient survives /voice on; /voice off cancels it.
  const confirmations = new Map<bigint, { id: string; identity: QuickHelpIdentity; sender: Sender; expires: number }>();
  // Serialize only consent actions, not messages: a late confirmation must
  // not undo a subsequent /voice off while its database write is pending.
  const changes = new Map<bigint, Promise<void>>();
  async function change(sender: Sender, action: () => Promise<void>) {
    const previous = changes.get(sender.telegramId) ?? Promise.resolve();
    const current = previous.catch(() => {}).then(action);
    changes.set(sender.telegramId, current);
    try { await current; } finally {
      if (changes.get(sender.telegramId) === current) changes.delete(sender.telegramId);
    }
  }
  const sameLink = (a: QuickHelpIdentity | null, b: QuickHelpIdentity) => a?.id === b.id && a.link === b.link;

  async function deliver(
    sender: Sender, original: QuickHelpIdentity, reply: Reply, text: string, buttons?: Keyboard,
    subject?: Subject | null, urgent = false,
  ) {
    const authorized = async () => {
      if (subject && !(await deps.subjects(original)).some((s) => s.id === subject.id && (!subject.adherence || s.adherence))) return null;
      const current = await deps.identity(sender);
      return sameLink(current, original) ? current : null;
    };
    const say = () => buttons ? reply(text, buttons) : reply(text);
    const current = await authorized();
    if (!current) return;
    if (urgent) await say();
    if (current.spokenAt && current.spokenAt === original.spokenAt && current.link && deps.speech.speak && deps.sendVoice
      && [...text].length <= 500) {
      try {
        if (urgent && (await authorized())?.spokenAt !== current.spokenAt) return;
        const audio = await deps.speech.speak(text, original.locale);
        const fresh = await authorized();
        if (!fresh) return;
        if (fresh.spokenAt === current.spokenAt) {
          await deps.sendVoice(sender, audio, text, buttons);
          return;
        }
      } catch {
        // Never log processor or Telegram errors: they can contain the reply.
      }
      if (!urgent && await authorized()) await say();
    } else if (!urgent) await say();
  }

  function forget(id: string) {
    const entry = pending.get(id);
    if (entry) clearTimeout(entry.expiry);
    pending.delete(id);
  }

  function hold(sender: Sender, userId: string, note: RelayBody, choices: Subject[]) {
    if (pending.size >= MAX_PENDING) {
      const oldest = pending.keys().next().value;
      if (oldest) forget(oldest);
    }
    const id = crypto.randomUUID();
    const expiry = setTimeout(() => forget(id), PENDING_TTL_MS);
    expiry.unref();
    pending.set(id, { sender, userId, note, choices, expiresAt: now().getTime() + PENDING_TTL_MS, expiry });
    return id;
  }

  function get(id: string, sender: Sender, identity: QuickHelpIdentity) {
    const entry = pending.get(id);
    if (!entry) return null;
    if (entry.expiresAt <= now().getTime()) {
      forget(id);
      return null;
    }
    return entry.userId === identity.id && sameSender(entry.sender, sender) ? entry : null;
  }

  function keyboard(id: string, locale: SpeechLocale): Keyboard {
    return [[{ text: words[locale].add, callback_data: `v1:inbox:${id}` }]];
  }

  async function result(
    sender: Sender, identity: QuickHelpIdentity, subject: Subject | null, note: RelayBody,
    reply: Reply, open = false, missingName?: string,
  ) {
    const t = words[identity.locale];
    const id = hold(sender, identity.id, note, []);
    const buttons = keyboard(id, identity.locale);
    const link = open ? urlButton(identity.locale, deps.appOrigin) : null;
    if (link) buttons.unshift([link]);
    const text = missingName ? t.missing(missingName)
      : subject ? answerFromSummary(subject, await deps.summary(identity, subject.id, now()), identity.locale, now(), note.body)
        : open ? t.unsupported : t.noSummary;
    if ((await deps.identity(sender))?.id !== identity.id) {
      forget(id);
      return;
    }
    await deliver(sender, identity, reply, text, buttons, subject);
  }

  async function urgent(sender: Sender, identity: QuickHelpIdentity, reply: Reply) {
    const t = words[identity.locale];
    const button = urlButton(identity.locale, deps.appOrigin, true);
    await deliver(sender, identity, reply, `${t.urgent}\n\n${t.family}`, button ? [[button]] : undefined, null, true);
  }

  return {
    async voiceCommand(sender: Sender, args: string, reply: Reply) {
      return change(sender, async () => {
        const identity = await deps.identity(sender);
        if (!identity?.link || !deps.setVoice) return;
        const t = words[identity.locale];
        const command = normalized(args);
        if (command === "off") {
          confirmations.delete(sender.telegramId);
          if (await deps.setVoice(sender, identity, false) && sameLink(await deps.identity(sender), identity)) await reply(t.voiceOff);
        } else if (command === "on") {
          const id = crypto.randomUUID();
          const oldest = confirmations.keys().next().value;
          if (confirmations.size >= MAX_PENDING && oldest !== undefined) confirmations.delete(oldest);
          confirmations.set(sender.telegramId, { id, sender, identity, expires: now().getTime() + PENDING_TTL_MS });
          await reply(t.disclosure, [[{ text: t.confirm, callback_data: `v1:voice:${id}` }]]);
        } else await reply(t.voiceRetry);
      });
    },
    async message(sender: Sender, message: Message, reply: Reply) {
      const identity = await deps.identity(sender);
      if (!identity) return;
      const t = words[identity.locale];
      let text: string;
      if ("voice" in message) {
        const voice = message.voice;
        if (voice.duration > VOICE_MAX_SECONDS || (voice.bytes ?? 0) > VOICE_MAX_BYTES) {
          await reply(t.length);
          return;
        }
        try {
          const audio = await deps.download(voice.fileId);
          text = await deps.speech.transcribe(audio, "audio/ogg", identity.locale);
        } catch (error) {
          const reason = error instanceof SpeechUnavailable ? error.reason : "unavailable";
          const feedback = { length: t.length, busy: t.busy, unsupported: t.unsupportedVoice, unavailable: t.unavailable };
          await reply(feedback[reason]);
          return;
        }
      } else {
        text = message.text;
      }
      text = text.trim();
      if (!text) {
        if ("voice" in message) await reply(t.unsupportedVoice);
        return;
      }

      if (/\bsos\b/iu.test(text) || isUrgentText(text)) {
        await urgent(sender, identity, reply);
        return;
      }

      text = [...text].slice(0, MAX_TEXT).join("");
      const note: RelayBody = { body: text, kind: "voice" in message ? "voice_transcript" : "text", locale: identity.locale };
      const intent = await deps.speech.classify(text, identity.locale).catch(() => ({ intent: "UNAVAILABLE" }));
      if (intent.intent === "URGENT_HELP") {
        await urgent(sender, identity, reply);
        return;
      }

      if (writeRequest.test(normalized(text))) {
        if ((await deps.identity(sender))?.id !== identity.id) return;
        const button = urlButton(identity.locale, deps.appOrigin);
        await deliver(sender, identity, reply, t.unsupported, button ? [[button]] : undefined);
        return;
      }

      // A typed choice can only resolve an outstanding prompt from this same chat and account.
      const original = [...pending.keys()].reverse().flatMap((id) => {
        const entry = get(id, sender, identity);
        if (!entry) return [];
        const exact = entry.choices.filter((choice) => normalized(choice.name) === normalized(text));
        return exact.length === 1 ? exact : [];
      })[0];
      const named = namedDoseQuestion(text);
      if (!original && !named && !nextDoseQuestion.test(text) && intent.intent !== "QUERY_TODAY") {
        if ((await deps.identity(sender))?.id !== identity.id) return;
        const guide = await deps.guides?.answer(text, identity.locale).catch(() => null);
        if ((await deps.identity(sender))?.id !== identity.id) return;
        if (guide?.sources.length) {
          const citations = guide.sources.map(({ publisher, title }) => `Source: ${publisher}, ${title}`);
          const passage = [guide.text, guide.caveat, ...citations].filter(Boolean).join("\n");
          if (passage.length <= 4096) {
            await deliver(sender, identity, reply, passage);
            return;
          }
        }
        await result(sender, identity, null, note, reply, true);
        return;
      }
      if ((await deps.identity(sender))?.id !== identity.id) return;
      const allowed = await deps.subjects(identity);
      const matches = original ? allowed.filter((choice) => choice.id === original.id)
        : named ? allowed.filter((choice) => normalized(choice.name) === normalized(named))
          : allowed.filter((choice) => nameInText(text, choice.name));

      if ((original || named) && matches.length === 0) {
        await result(sender, identity, null, note, reply, false, named ?? original?.name);
        return;
      }
      const own = allowed.filter((choice) => choice.own);
      const candidates = matches.length ? matches : own.length === 1 ? own : allowed;
      const sole = candidates.length === 1 ? candidates[0] : undefined;
      if (sole && (matches.length === 1 || sole.own)) {
        await result(sender, identity, sole, note, reply);
        return;
      }
      if (!candidates.length) {
        await result(sender, identity, null, note, reply);
        return;
      }
      const choices = candidates.slice(0, 20);
      const id = hold(sender, identity.id, note, choices);
      const buttons: Keyboard = choices.map((choice, index) => [{ text: choice.name, callback_data: `v1:summary:${id}:${index}` }]);
      await reply(t.choose, [...buttons, ...keyboard(id, identity.locale)]);
    },

    async unsupportedMedia(sender: Sender, reply: Reply) {
      const identity = await deps.identity(sender);
      if (identity) await reply(words[identity.locale].unsupportedVoice);
    },

    async callback(sender: Sender, data: string, reply: Reply) {
      if (data.startsWith("v1:voice:")) {
        return change(sender, async () => {
          const challenge = confirmations.get(sender.telegramId);
          if (!challenge || data !== `v1:voice:${challenge.id}` || !sameSender(sender, challenge.sender)) return;
          confirmations.delete(sender.telegramId);
          const identity = await deps.identity(sender);
          if (!identity || !sameLink(identity, challenge.identity) || !deps.setVoice) return;
          const t = words[identity.locale];
          if (now().getTime() >= challenge.expires) return reply(t.voiceRetry);
          if (await deps.setVoice(sender, identity, true) && sameLink(await deps.identity(sender), identity)) await reply(t.voiceOn);
        });
      }
      const save = inboxAction.exec(data);
      const choose = choiceAction.exec(data);
      const id = save?.[1] ?? choose?.[1];
      if (!id) return;
      const identity = await deps.identity(sender);
      if (!identity) return;
      const t = words[identity.locale];
      const entry = get(id, sender, identity);
      if (!entry) {
        await reply(t.expired);
        return;
      }
      if (save) {
        forget(id);  // Consume before awaiting the write. A second tap cannot enqueue twice.
        const saved = await deps.enqueue(sender, identity, id, entry.note, now());
        await reply(saved ? t.saved : t.expired);
      } else {
        const picked = entry.choices[Number(choose?.[2])];
        if (!picked) return;
        const allowed = (await deps.subjects(identity)).find((choice) => choice.id === picked.id);
        if (!allowed) {
          await reply(t.missing(picked.name));
          return;
        }
        const summary = await deps.summary(identity, allowed.id, now());
        if ((await deps.identity(sender))?.id !== identity.id) return;
        await deliver(sender, identity, reply, answerFromSummary(allowed, summary, identity.locale, now(), entry.note.body), undefined, allowed);
      }
    },
  };
}

type Wiring = { token: string; apiInternalUrl: string; appOrigin: string };

async function loadIdentity(db: Db, sender: Sender) {
  const [row] = await db.select({
    id: user.id, locale: user.locale, role: user.role,
    link: sql<string>`extract(epoch from ${telegramLinks.linkedAt})::text`,
    spokenAt: sql<string | null>`case when ${telegramLinks.spokenRepliesAt} >= ${telegramLinks.linkedAt}
      then extract(epoch from ${telegramLinks.spokenRepliesAt})::text end`,
  }).from(telegramLinks).innerJoin(user, eq(user.id, telegramLinks.userId))
    .where(and(
      eq(telegramLinks.telegramUserId, sender.telegramId), eq(telegramLinks.chatId, sender.chatId),
      isNull(telegramLinks.unlinkedAt), isNull(user.deletedAt),
      sql`(${user.banned} IS DISTINCT FROM true OR ${user.banExpires} <= now())`,
    )).limit(1);
  if (!row || row.role !== "user") return null;
  return { ...row, role: "user" };
}

export async function downloadVoice(api: Pick<Bot["api"], "getFile">, token: string, fileId: string, request: typeof fetch): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(10_000);
  // grammY's Node types refer to its abort-controller shim; it also accepts Node's native signal at runtime.
  const file = await api.getFile(fileId, signal as unknown as Parameters<Bot["api"]["getFile"]>[1]);
  if ((file.file_size ?? 0) > VOICE_MAX_BYTES) throw new SpeechUnavailable("length");
  const path = file.file_path;
  if (!path || !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:ogg|oga|opus)$/i.test(path)) throw new SpeechUnavailable("unsupported");
  const response = await request(`https://api.telegram.org/file/bot${token}/${path}`, { signal, redirect: "error" });
  if (!response.ok || !response.body) throw new SpeechUnavailable("unavailable");
  if (Number(response.headers.get("content-length")) > VOICE_MAX_BYTES) {
    await response.body.cancel().catch(() => {});
    throw new SpeechUnavailable("length");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      received += chunk.value.length;
      if (received > VOICE_MAX_BYTES) throw new SpeechUnavailable("length");
      chunks.push(chunk.value);
    }
    return Buffer.concat(chunks, received);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createQuickHelpDb(db: Db) {
  return {
    async identity(sender: Sender): Promise<QuickHelpIdentity | null> {
      const linked = await loadIdentity(db, sender);
      return linked && { id: linked.id, link: linked.link, spokenAt: linked.spokenAt, locale: `${toLocale(linked.locale)}-IN` as SpeechLocale };
    },
    async setVoice(sender: Sender, identity: QuickHelpIdentity, enabled: boolean): Promise<boolean> {
      if (!identity.link) return false;
      return db.transaction(async (tx) => {
        const [changed] = await tx.update(telegramLinks).set({ spokenRepliesAt: enabled ? sql`clock_timestamp()` : null })
          .where(and(eq(telegramLinks.userId, identity.id), eq(telegramLinks.telegramUserId, sender.telegramId),
            eq(telegramLinks.chatId, sender.chatId), isNull(telegramLinks.unlinkedAt),
            sql`extract(epoch from ${telegramLinks.linkedAt})::text = ${identity.link}`,
            sql`exists (select 1 from ${user} where ${user.id} = ${identity.id} and ${user.role} = 'user'
              and ${user.deletedAt} is null and (${user.banned} is distinct from true or ${user.banExpires} <= now()))`,
          )).returning({ id: telegramLinks.userId });
        if (!changed) return false;
        await audit(tx, { actorUserId: identity.id, actorRole: "user", action: "telegram.spoken_replies", outcome: "ok",
          resourceType: "telegram_link", resourceId: identity.id, meta: { enabled } });
        return true;
      });
    },
    subjects(identity: QuickHelpIdentity): Promise<Subject[]> {
      return db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.user_id', ${identity.id}, true)`);
        const rows = await tx.select({
          id: subjects.id, name: subjects.displayName, owner: subjects.ownerUserId,
          claimed: subjects.claimedByUserId, scopes: careLinks.scopes,
        }).from(subjects)
          .leftJoin(careLinks, and(eq(careLinks.subjectId, subjects.id), eq(careLinks.granteeUserId, identity.id), eq(careLinks.status, "active")))
          .where(and(isNull(subjects.erasedAt), or(
            eq(subjects.ownerUserId, identity.id), eq(subjects.claimedByUserId, identity.id),
            sql`'view_summary' = ANY(${careLinks.scopes})`,
          ))).orderBy(subjects.displayName, subjects.id);
        return rows.map((row) => {
          const own = row.owner === identity.id || row.claimed === identity.id;
          return { id: row.id, name: row.name, own, adherence: own || Boolean(row.scopes?.includes("view_adherence")) };
        });
      });
    },
    summary(identity: QuickHelpIdentity, subjectId: string, now: Date): Promise<Snapshot | null> {
      return db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.user_id', ${identity.id}, true)`);
        // Check both scopes again at point of use, including after a name button was shown.
        const caller = { id: identity.id, email: "", role: "user", name: null, locale: identity.locale, timezone: null } satisfies AuthUser;
        if (!await can(tx, caller, "view_summary", subjectId) || !await can(tx, caller, "view_adherence", subjectId)) return null;
        return getLatestSummaryForSubject(tx, subjectId, now);
      });
    },
    enqueue(sender: Sender, identity: QuickHelpIdentity, id: string, note: RelayBody, now: Date): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [active] = await tx.select({ id: user.id }).from(telegramLinks).innerJoin(user, eq(user.id, telegramLinks.userId))
          .where(and(
            eq(telegramLinks.userId, identity.id), eq(telegramLinks.telegramUserId, sender.telegramId),
            eq(telegramLinks.chatId, sender.chatId), isNull(telegramLinks.unlinkedAt), isNull(user.deletedAt), eq(user.role, "user"),
            sql`(${user.banned} IS DISTINCT FROM true OR ${user.banExpires} <= ${now})`,
          )).for("update");
        if (!active) return false;
        const inserted = await tx.insert(inboxRelay).values({
          id, userId: identity.id, ...note, source: "telegram", receivedAt: now, expiresAt: new Date(now.getTime() + RELAY_TTL_MS),
        }).onConflictDoNothing().returning({ id: inboxRelay.id });
        if (inserted.length) await audit(tx, {
          actorUserId: identity.id, actorRole: "user", action: "inbox_relay.create", outcome: "ok",
          resourceType: "inbox_relay", resourceId: id,
        });
        return true;
      });
    },
  };
}

export function registerQuickHelp(bot: Bot, db: Db, config: Wiring, request: typeof fetch = fetch) {
  const help = createQuickHelp({
    appOrigin: config.appOrigin,
    ...createQuickHelpDb(db),
    guides: createGuidesClient(config.apiInternalUrl, request),
    speech: createSpeechClient(config.apiInternalUrl, request),
    async sendVoice(sender, audio, caption, buttons) {
      await bot.api.sendVoice(String(sender.chatId), new InputFile(audio, "reply.ogg"), {
        caption, protect_content: true,
        ...(buttons?.length ? { reply_markup: { inline_keyboard: buttons } } : {}),
      });
    },
    download: (fileId) => downloadVoice(bot.api, config.token, fileId, request),
  });

  const senderOf = (chat: { type: string; id: number } | undefined, from: { id: number; is_bot: boolean } | undefined): Sender | null =>
    chat?.type === "private" && from && !from.is_bot && chat.id === from.id
      ? { chatId: BigInt(chat.id), telegramId: BigInt(from.id) } : null;

  const send = (chatId: bigint): Reply => async (text, buttons) => {
    await bot.api.sendMessage(String(chatId), text, {
      link_preview_options: { is_disabled: true },
      ...(buttons?.length ? { reply_markup: { inline_keyboard: buttons } } : {}),
    }).catch(() => {});
  };

  const dedupe = createUpdateDedupe({ max: 1000, ttlMs: 10 * 60_000 });
  bot.on("message:text", async (ctx, next) => {
    if (ctx.message.text.startsWith("/")) return next();
    if (dedupe.seen(ctx.update.update_id)) return;
    const sender = senderOf(ctx.chat, ctx.from);
    if (sender) await help.message(sender, { text: ctx.message.text }, send(sender.chatId));
  });
  bot.on("message:voice", async (ctx) => {
    if (dedupe.seen(ctx.update.update_id)) return;
    const sender = senderOf(ctx.chat, ctx.from);
    if (sender) {
      const { file_id: fileId, duration, file_size: bytes } = ctx.message.voice;
      await help.message(sender, { voice: { fileId, duration, bytes } }, send(sender.chatId));
    }
  });
  bot.on(["message:audio", "message:document"], async (ctx) => {
    const sender = senderOf(ctx.chat, ctx.from);
    if (sender) await help.unsupportedMedia(sender, send(sender.chatId));
  });
  bot.callbackQuery(/^v1:(?:inbox|summary|voice):/u, async (ctx) => {
    const sender = senderOf(ctx.chat, ctx.from);
    if (!sender) return;
    await ctx.answerCallbackQuery().catch(() => {});
    await help.callback(sender, ctx.callbackQuery.data, send(sender.chatId));
  });
  return async (ctx: CommandContext<Context>) => {
    if (dedupe.seen(ctx.update.update_id)) return;
    const sender = senderOf(ctx.chat, ctx.from);
    if (sender) await help.voiceCommand(sender, ctx.match, send(sender.chatId));
  };
}
