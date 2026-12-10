import type { FeatureCatalog, TranslatedMessageValue } from "../../types";
import type { K } from "../en/notifications";

// Machine drafts; reviewed stays false until native review.
const m: Record<K, string> = {
  "notifications.heading": "सूचनाएँ",
  "notifications.signedOut": "इस डिवाइस पर परिवार के अपडेट पाने के लिए साइन इन करें।",
  "notifications.devBuild": "सूचनाएँ इंस्टॉल किए गए या प्रोडक्शन वेब ऐप में काम करती हैं।",
  "notifications.native": "Android ऐप में, दवा की याद फ़ोन के अलार्म से आती है (सेटिंग्स, रिमाइंडर)। परिवार की अपडेट सूचनाएँ Android ऐप में अभी उपलब्ध नहीं हैं।",
  "notifications.unsupported": "यह ब्राउज़र Sva की सूचनाएँ नहीं दिखा सकता।",
  "notifications.needsInstall": "iPhone पर, पहले Sva को अपनी होम स्क्रीन पर जोड़ें।",
  "notifications.installLink": "Sva इंस्टॉल करने का तरीका",
  "notifications.denied": "Sva के लिए सूचनाएँ बंद हैं। आप अपने ब्राउज़र की साइट सेटिंग में इन्हें फिर से चालू कर सकते हैं।",
  "notifications.notConfigured": "इस सर्वर पर सूचनाएँ अभी सेट नहीं हैं।",
  "notifications.explain": "सूचना में केवल \"Sva: you have an update\" लिखा होगा, स्वास्थ्य की कोई जानकारी नहीं। पहुँचने की गारंटी नहीं है। सूचना Sva का सर्वर भेजता है।",
  "notifications.turnOn": "सूचनाएँ चालू करें",
  "notifications.turnOff": "बंद करें",
  "notifications.on": "इस डिवाइस पर सूचनाएँ चालू हैं।",
  "notifications.off": "इस डिवाइस पर सूचनाएँ बंद हैं।",
  "notifications.failed": "सूचनाएँ बदली नहीं जा सकीं। फिर से कोशिश करें।",
  "notifications.working": "काम हो रहा है...",
};

export const hi: FeatureCatalog<K>["hi"] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { text: v, reviewed: false }])) as Record<K, TranslatedMessageValue>;
