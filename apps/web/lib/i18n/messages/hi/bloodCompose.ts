import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/bloodCompose";

type NewKey = "bloodCompose.missing" | "bloodCompose.pastDate" | "bloodCompose.signedOut.body" | "bloodCompose.signedOut.action";
// Added after the fluent review, so not reviewed yet (ADR 0012).
const unreviewed: Record<NewKey, string> = {
  "bloodCompose.signedOut.body": "रक्त मांगने या दाता समूह से जुड़ने के लिए साइन इन करें। आपके स्वास्थ्य रिकॉर्ड इसी डिवाइस पर रहते हैं।",
  "bloodCompose.signedOut.action": "रक्त मांगने के लिए साइन इन करें",
  "bloodCompose.missing": "अभी भरना है: {fields}।",
  "bloodCompose.pastDate": "आज या बाद की तारीख चुनें।",
};

// Reviewed by a fluent reader (docs/i18n-review.md).
const m: Record<Exclude<K, NewKey>, string> = {
  "bloodCompose.title": "रक्त के लिए संदेश",
  "bloodCompose.msg.need": "रक्त चाहिए: {group} {component}, {units} यूनिट।",
  "bloodCompose.msg.where": "अस्पताल: {hospital}, {district}।",
  "bloodCompose.msg.when": "कब तक चाहिए: {when}।",
  "bloodCompose.msg.contact": "संपर्क: {contact}",
  "bloodCompose.msg.noContact": "यह संदेश जिसने भेजा है, उसे जवाब दें।",
  "bloodCompose.msg.neverPay": "रक्त के लिए किसी को पैसे न दें।",
  "bloodCompose.msg.centreDecides": "रक्त दे सकते हैं या नहीं, यह ब्लड सेंटर तय करता है।",
  "bloodCompose.msg.pointers": "आधिकारिक मदद: Pol-Blood (keralapolice.gov.in/pol-blood) और eRaktKosh (eraktkosh.mohfw.gov.in)।",
  "bloodCompose.component.whole_blood": "संपूर्ण रक्त",
  "bloodCompose.component.red_cells": "लाल रक्त कोशिकाएँ",
  "bloodCompose.component.platelets": "प्लेटलेट्स",
  "bloodCompose.component.plasma": "प्लाज़्मा",
  "bloodCompose.district.thiruvananthapuram": "तिरुवनंतपुरम",
  "bloodCompose.district.kollam": "कोल्लम",
  "bloodCompose.district.pathanamthitta": "पत्तनंतिट्टा",
  "bloodCompose.district.alappuzha": "अलप्पुझा",
  "bloodCompose.district.kottayam": "कोट्टयम",
  "bloodCompose.district.idukki": "इडुक्की",
  "bloodCompose.district.ernakulam": "एर्नाकुलम",
  "bloodCompose.district.thrissur": "त्रिशूर",
  "bloodCompose.district.palakkad": "पलक्कड़",
  "bloodCompose.district.malappuram": "मलप्पुरम",
  "bloodCompose.district.kozhikode": "कोझिकोड",
  "bloodCompose.district.wayanad": "वायनाड",
  "bloodCompose.district.kannur": "कन्नूर",
  "bloodCompose.district.kasaragod": "कासरगोड",
  "bloodCompose.hub.title": "रक्त के लिए संदेश",
  "bloodCompose.field.language": "संदेश की भाषा",
  "bloodCompose.field.group": "ब्लड ग्रुप",
  "bloodCompose.field.component": "क्या चाहिए",
  "bloodCompose.field.units": "यूनिट",
  "bloodCompose.field.hospital": "अस्पताल",
  "bloodCompose.field.district": "ज़िला",
  "bloodCompose.field.date": "कब तक चाहिए",
  "bloodCompose.field.time": "समय",
  "bloodCompose.field.contactName": "नाम",
  "bloodCompose.field.contactPhone": "फ़ोन",
  "bloodCompose.contactWarn": "जिन्हें आप भेजेंगे, सभी को यह नंबर दिखेगा।",
  "bloodCompose.choose": "चुनें",
  "bloodCompose.preview": "आपका संदेश",
  "bloodCompose.copy": "कॉपी करें",
  "bloodCompose.copied": "कॉपी हो गया",
  "bloodCompose.copyFailed": "कॉपी नहीं हुआ। संदेश चुनकर कॉपी करें।",
  "bloodCompose.whatsapp": "WhatsApp",
  "bloodCompose.telegram": "Telegram",
  "bloodCompose.sms": "SMS",
  "bloodCompose.share": "साझा करें",
  "bloodCompose.sendNote": "भेजना आपको खुद है। Sva कुछ भेजता या सहेजता नहीं।",
  "bloodCompose.contactToggle": "संपर्क जोड़ें (वैकल्पिक)",
  "bloodCompose.unitsLess": "यूनिट घटाएँ",
  "bloodCompose.unitsMore": "यूनिट बढ़ाएँ",
};

export const hi: FeatureCatalog<K>["hi"] = Object.fromEntries([...Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: true }]), ...Object.entries(unreviewed).map(([k, v]) => [k, { text: v, reviewed: false }])]) as Record<K, TranslatedMessageValue>;
