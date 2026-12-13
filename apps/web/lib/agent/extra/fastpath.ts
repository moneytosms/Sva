import type { AgentToolName } from "@sva/contracts";
import { normalizeCommand } from "@/lib/ayu/visitWalkthrough";

// Exact phrases only: uncertain input goes to the ordinary intent flow.
export function readingFastPath(utterance: string): {
  name: "record_reading";
  args: { kind: "bp"; value: string };
} | null {
  const match = /^(?:i want to record my bp|record my bp|मेरी बीपी दर्ज करें|എന്റെ ബിപി രേഖപ്പെടുത്തുക)\s+(\d{1,3})\s*(?:over|\/|ऊपर|മുകളിൽ)\s*(\d{1,3})[.!]?$/iu.exec(utterance.trim());
  if (!match) return null;
  return { name: "record_reading", args: { kind: "bp", value: `${match[1]}/${match[2]}` } };
}

type Call = { name: AgentToolName; args: Record<string, unknown> };

// Hindi and Malayalam phrases are pending native review.
const phrases: Record<"en" | "hi" | "ml", ReadonlyArray<readonly [string, AgentToolName, Record<string, unknown>]>> = {
  en: [
    ["show my documents", "list_documents", {}],
    ["show my appointments", "list_appointments", {}],
    ["show my refills", "refill_status", {}],
    ["show my emergency card", "show_emergency_card", {}],
    ["open checklist", "open_checklist", {}],
    ["ask for blood", "ask_for_blood", {}],
    ["prepare for my visit", "prepare_visit", {}],
    ["change language to english", "set_language", { locale: "en" }],
    ["change language to hindi", "set_language", { locale: "hi" }],
    ["change language to malayalam", "set_language", { locale: "ml" }],
    ["share my medicines", "share_with_circle", { what: "medicines" }],
    ["share today", "share_with_circle", { what: "today" }],
    ["share my summary", "share_with_circle", { what: "summary" }],
  ],
  hi: [
    ["मेरे दस्तावेज़ दिखाओ", "list_documents", {}],
    ["मेरी अपॉइंटमेंट दिखाओ", "list_appointments", {}],
    ["मेरी दवाओं का स्टॉक दिखाओ", "refill_status", {}],
    ["मेरा आपातकालीन कार्ड दिखाओ", "show_emergency_card", {}],
    ["चेकलिस्ट खोलो", "open_checklist", {}],
    ["खून के लिए पूछो", "ask_for_blood", {}],
    ["मेरी मुलाकात की तैयारी करो", "prepare_visit", {}],
    ["भाषा हिंदी करो", "set_language", { locale: "hi" }],
    ["भाषा अंग्रेजी करो", "set_language", { locale: "en" }],
    ["भाषा मलयालम करो", "set_language", { locale: "ml" }],
    ["मेरी दवाएं साझा करो", "share_with_circle", { what: "medicines" }],
    ["आज की जानकारी साझा करो", "share_with_circle", { what: "today" }],
    ["मेरा सारांश साझा करो", "share_with_circle", { what: "summary" }],
  ],
  ml: [
    ["എന്റെ രേഖകൾ കാണിക്കൂ", "list_documents", {}],
    ["എന്റെ കൂടിക്കാഴ്ചകൾ കാണിക്കൂ", "list_appointments", {}],
    ["എന്റെ മരുന്നുകളുടെ ബാക്കി കാണിക്കൂ", "refill_status", {}],
    ["എന്റെ അടിയന്തര കാർഡ് കാണിക്കൂ", "show_emergency_card", {}],
    ["ചെക്ക്‌ലിസ്റ്റ് തുറക്കൂ", "open_checklist", {}],
    ["രക്തം ആവശ്യപ്പെടുക", "ask_for_blood", {}],
    ["എന്റെ സന്ദർശനത്തിന് തയ്യാറാക്കൂ", "prepare_visit", {}],
    ["ഭാഷ മലയാളമാക്കൂ", "set_language", { locale: "ml" }],
    ["ഭാഷ ഇംഗ്ലീഷാക്കൂ", "set_language", { locale: "en" }],
    ["ഭാഷ ഹിന്ദിയാക്കൂ", "set_language", { locale: "hi" }],
    ["എന്റെ മരുന്നുകൾ പങ്കിടുക", "share_with_circle", { what: "medicines" }],
    ["ഇന്നത്തെ വിവരങ്ങൾ പങ്കിടുക", "share_with_circle", { what: "today" }],
    ["എന്റെ സംഗ്രഹം പങ്കിടുക", "share_with_circle", { what: "summary" }],
  ],
};

export function extraFastPath(utterance: string, locale: "en" | "hi" | "ml", original = utterance): Call | null {
  const reading = readingFastPath(original) ?? readingFastPath(utterance);
  if (reading) return reading;
  const symptom = /^(?:(?:hey|ok|okay)\s+)?(?:ayu\s+)?(?:please\s+)?(?:log symptom|record symptom|लक्षण दर्ज करें|ലക്ഷണം രേഖപ്പെടുത്തുക)\s+(.+)$/iu.exec(original.trim());
  if (symptom) return { name: "log_symptom", args: { text: symptom[1] } };
  const note = /^(?:add note|नोट जोड़ें|കുറിപ്പ് ചേർക്കുക)\s+(.+)$/iu.exec(original.trim());
  if (note) return { name: "add_note", args: { text: note[1] } };
  const document = /^(?:read document|दस्तावेज़ पढ़ें|രേഖ വായിക്കുക)\s+([\w-]{1,64})$/iu.exec(original.trim());
  if (document) return { name: "read_document", args: { documentId: document[1] } };
  const appointment = /^(?:add appointment|अपॉइंटमेंट जोड़ें|കൂടിക്കാഴ്ച ചേർക്കുക)\s+(.+?)\s+(\d{4}-\d{2}-\d{2})$/iu.exec(original.trim());
  if (appointment) return { name: "add_appointment", args: { title: appointment[1], when: appointment[2] } };
  const command = normalizeCommand(utterance);
  const match = phrases[locale].find(([phrase]) => normalizeCommand(phrase) === command);
  return match ? { name: match[1], args: match[2] } : null;
}
