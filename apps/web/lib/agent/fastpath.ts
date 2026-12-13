// Deterministic first: an utterance that existing rules understand becomes a tool call
// without any network request. Non-English phrases are pending native review.
import { ayuNavigation } from "@/lib/ayu/navigation";
import { placeIntent } from "@/lib/ayu/placeIntent";
import { classify } from "@/lib/ayu/rules";
import { normalizeCommand } from "@/lib/ayu/visitWalkthrough";
import { isUrgent } from "@/lib/plan/urgent";
import type { AgentToolCall, AgentToolName } from "./contract";
import { type AgentLocale, registeredRules } from "./registry";

const MEDICINES = [
  /^(?:what|which) (?:are )?(?:all )?my (?:medicines|medications|tablets)(?: are)?$/u,
  /^(?:what|which) (?:medicines|medications|tablets) do i (?:take|have)$/u,
  /^(?:tell me|read|list) my (?:medicines|medications|tablets)$/u,
  /^मेरी दवा(?:एं|इयां|एँ|इयाँ)? (?:क्या हैं|कौन सी हैं|बताओ)$/u,
  /^എന്റെ മരുന്നുകൾ (?:ഏതൊക്കെയാണ്|എന്തൊക്കെയാണ്|പറയൂ)$/u,
];
const TODAY = [
  /^(?:did|have) i (?:take|taken) (?:my )?(?:medicine|medicines|medication|tablet|tablets)(?: today)?$/u,
  /^(?:what|which) (?:medicines|tablets) (?:do i take |are )?(?:for )?today$/u,
  /^क्या मैंने (?:आज )?(?:अपनी )?दवा (?:ली|खाई)(?: है)?$/u,
  /^ഞാൻ (?:ഇന്ന് )?മരുന്ന് കഴിച്ചോ$/u,
];
// normalizeCommand turns apostrophes into spaces: "I'm" is "i m".
const START = [
  /^(?:(?:i m|i am) (?:at|with) the doctor )?start (?:listening|recording)$/u,
  /^(?:i m|i am) (?:at|with) the doctor$/u,
  /^(?:सुनना|रिकॉर्डिंग) शुरू करो$/u,
  /^(?:കേൾക്കാൻ|റെക്കോർഡിംഗ്) (?:തുടങ്ങൂ|തുടങ്ങുക)$/u,
];
const STOP = [
  /^(?:(?:we re|we are) done )?(?:stop(?: listening| recording)?)$/u,
  /^(?:we re|we are) done$/u,
  /^(?:बंद करो|रुको|हो गया)$/u,
  /^(?:നിർത്തൂ|നിർത്തുക|കഴിഞ്ഞു)$/u,
];
const SUMMARY = [/^(?:read|tell me|what is in) (?:my |the )?(?:pre visit|visit) summary$/u];
const REMIND = /^(?:remind me|test reminder|set a test reminder)(?: again)? in (a|one|two|five|ten|\d{1,3}) (second|seconds|minute|minutes)$/u;
const REMIND_NATIVE = [/^(?:एक मिनट में याद दिलाओ|मुझे एक मिनट में याद दिलाओ)$/u, /^(?:ഒരു മിനിറ്റിൽ ഓർമ്മിപ്പിക്കൂ|ഒരു മിനിറ്റ് കഴിഞ്ഞ് ഓർമ്മിപ്പിക്കൂ)$/u];
const NUMBERS: Record<string, number> = { a: 1, one: 1, two: 2, five: 5, ten: 10 };
const ACCESSIBLE = /(?<![\p{L}\p{M}])(?:wheelchair(?: accessible| friendly)?|accessible)(?![\p{L}\p{M}])/gu;

const call = (name: AgentToolName, args: Record<string, unknown> = {}): AgentToolCall => ({ id: crypto.randomUUID(), name, args });

export function fastPath(utterance: string, locale: AgentLocale): AgentToolCall | "urgent" | null {
  if (isUrgent(utterance)) return "urgent";
  const said = normalizeCommand(utterance).replace(/^(?:hey |ok |okay )?(?:ayu )?(?:please )?/u, "").replace(/ please$/u, "");
  if (!said) return null;
  for (const rule of registeredRules()) {
    const hit = rule(said, locale, utterance);
    if (hit) return { ...hit, id: crypto.randomUUID() };
  }
  const is = (list: RegExp[]) => list.some((re) => re.test(said));
  if (is(MEDICINES)) return call("read_medicines");
  if (is(TODAY)) return call("read_today");
  if (is(START)) return call("start_consultation");
  if (is(STOP)) return call("stop_consultation");
  if (is(SUMMARY)) return call("read_visit_summary");
  const remind = REMIND.exec(said);
  if (remind) {
    const n = NUMBERS[remind[1]] ?? Number(remind[1]);
    const seconds = remind[2].startsWith("minute") ? n * 60 : n;
    return call("schedule_test_reminder", { inSeconds: Math.min(600, Math.max(10, seconds)) });
  }
  if (is(REMIND_NATIVE)) return call("schedule_test_reminder", { inSeconds: 60 });
  const accessible = said.search(ACCESSIBLE) >= 0;
  const place = placeIntent(said.replace(ACCESSIBLE, " "));
  if (place?.category) return call("find_places", { ...place, ...(accessible && { accessible }) });
  const nav = ayuNavigation(utterance);
  if (nav?.kind === "page") return call("navigate", { path: nav.href });
  if (classify(utterance).intent === "QUERY_TODAY") return call("read_today");
  return null;
}
