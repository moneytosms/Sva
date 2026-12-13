import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/bloodCompose";

type NewKey = "bloodCompose.missing" | "bloodCompose.pastDate" | "bloodCompose.signedOut.body" | "bloodCompose.signedOut.action";
// Added after the fluent review, so not reviewed yet (ADR 0012).
const unreviewed: Record<NewKey, string> = {
  "bloodCompose.signedOut.body": "രക്തം ആവശ്യപ്പെടാനോ ദാതാക്കളുടെ കൂട്ടായ്മയിൽ ചേരാനോ സൈൻ ഇൻ ചെയ്യുക. നിങ്ങളുടെ ആരോഗ്യ രേഖകൾ ഈ ഫോണിൽ തന്നെ തുടരും.",
  "bloodCompose.signedOut.action": "രക്തം ആവശ്യപ്പെടാൻ സൈൻ ഇൻ ചെയ്യുക",
  "bloodCompose.missing": "ബാക്കിയുള്ളവ: {fields}.",
  "bloodCompose.pastDate": "ഇന്നോ അതിനുശേഷമോ ഉള്ള തീയതി തിരഞ്ഞെടുക്കുക.",
};

// Reviewed by a fluent reader (docs/i18n-review.md).
const m: Record<Exclude<K, NewKey>, string> = {
  "bloodCompose.title": "രക്തം ആവശ്യപ്പെടുക",
  "bloodCompose.msg.need": "രക്തം ആവശ്യമുണ്ട്: {group} {component}, {units} യൂണിറ്റ്.",
  "bloodCompose.msg.where": "ആശുപത്രി: {hospital}, {district}.",
  "bloodCompose.msg.when": "ആവശ്യമുള്ള സമയം: {when}.",
  "bloodCompose.msg.contact": "ബന്ധപ്പെടാൻ: {contact}",
  "bloodCompose.msg.noContact": "ഈ സന്ദേശം പങ്കുവെച്ച വ്യക്തിക്ക് മറുപടി നൽകുക.",
  "bloodCompose.msg.neverPay": "രക്തത്തിനായി ആർക്കും പണം നൽകരുത്.",
  "bloodCompose.msg.centreDecides": "രക്തം നൽകാമോ എന്ന് ബ്ലഡ് സെന്റർ തീരുമാനിക്കും.",
  "bloodCompose.msg.pointers": "ഔദ്യോഗിക സഹായം: Pol-Blood (keralapolice.gov.in/pol-blood), eRaktKosh (eraktkosh.mohfw.gov.in).",
  "bloodCompose.component.whole_blood": "പൂർണ രക്തം",
  "bloodCompose.component.red_cells": "ചുവന്ന രക്താണുക്കൾ",
  "bloodCompose.component.platelets": "പ്ലേറ്റ്‌ലെറ്റുകൾ",
  "bloodCompose.component.plasma": "പ്ലാസ്മ",
  "bloodCompose.district.thiruvananthapuram": "തിരുവനന്തപുരം",
  "bloodCompose.district.kollam": "കൊല്ലം",
  "bloodCompose.district.pathanamthitta": "പത്തനംതിട്ട",
  "bloodCompose.district.alappuzha": "ആലപ്പുഴ",
  "bloodCompose.district.kottayam": "കോട്ടയം",
  "bloodCompose.district.idukki": "ഇടുക്കി",
  "bloodCompose.district.ernakulam": "എറണാകുളം",
  "bloodCompose.district.thrissur": "തൃശ്ശൂർ",
  "bloodCompose.district.palakkad": "പാലക്കാട്",
  "bloodCompose.district.malappuram": "മലപ്പുറം",
  "bloodCompose.district.kozhikode": "കോഴിക്കോട്",
  "bloodCompose.district.wayanad": "വയനാട്",
  "bloodCompose.district.kannur": "കണ്ണൂർ",
  "bloodCompose.district.kasaragod": "കാസർഗോഡ്",
  "bloodCompose.hub.title": "രക്തം ആവശ്യപ്പെടുക",
  "bloodCompose.field.language": "സന്ദേശത്തിന്റെ ഭാഷ",
  "bloodCompose.field.group": "രക്തഗ്രൂപ്പ്",
  "bloodCompose.field.component": "എന്താണ് വേണ്ടത്",
  "bloodCompose.field.units": "യൂണിറ്റ്",
  "bloodCompose.field.hospital": "ആശുപത്രി",
  "bloodCompose.field.district": "ജില്ല",
  "bloodCompose.field.date": "ആവശ്യമുള്ള തീയതി",
  "bloodCompose.field.time": "സമയം",
  "bloodCompose.field.contactName": "പേര്",
  "bloodCompose.field.contactPhone": "ഫോൺ",
  "bloodCompose.contactWarn": "ഈ സന്ദേശം ലഭിക്കുന്ന എല്ലാവർക്കും ഈ നമ്പർ കാണാം.",
  "bloodCompose.choose": "തിരഞ്ഞെടുക്കുക",
  "bloodCompose.preview": "നിങ്ങളുടെ സന്ദേശം",
  "bloodCompose.copy": "പകർത്തുക",
  "bloodCompose.copied": "പകർത്തി",
  "bloodCompose.copyFailed": "പകർത്താനായില്ല. എഴുത്ത് തിരഞ്ഞെടുത്ത് പകർത്തുക.",
  "bloodCompose.whatsapp": "WhatsApp",
  "bloodCompose.telegram": "Telegram",
  "bloodCompose.sms": "SMS",
  "bloodCompose.share": "പങ്കിടുക",
  "bloodCompose.sendNote": "അയയ്ക്കുന്നത് നിങ്ങൾ തന്നെയാണ്. Sva ഒന്നും അയയ്ക്കുകയോ സൂക്ഷിക്കുകയോ ചെയ്യുന്നില്ല.",
  "bloodCompose.contactToggle": "ബന്ധപ്പെടാനുള്ള വിവരം ചേർക്കുക (ഓപ്ഷണൽ)",
  "bloodCompose.unitsLess": "യൂണിറ്റ് കുറയ്ക്കുക",
  "bloodCompose.unitsMore": "യൂണിറ്റ് കൂട്ടുക",
};

export const ml: FeatureCatalog<K>["ml"] = Object.fromEntries([...Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: true }]), ...Object.entries(unreviewed).map(([k, v]) => [k, { text: v, reviewed: false }])]) as Record<K, TranslatedMessageValue>;
