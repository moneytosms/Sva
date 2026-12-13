import type { FeatureCatalog } from "../../types";
import type { K } from "../en/processing";

export const hi: FeatureCatalog<K>["hi"] = {
  "processing.heading": { text: "प्रोसेसिंग कहाँ होती है", reviewed: false },
  "processing.legend": { text: "चुनें कि आवाज़ और सुझाव कहाँ प्रोसेस हों", reviewed: false },
  "processing.option.device": { text: "केवल इसी डिवाइस पर", reviewed: false },
  "processing.option.server": { text: "आवाज़ और सुझावों के लिए Sva सर्वर का उपयोग करें", reviewed: false },
  "processing.device.voiceSoon": { text: "डिवाइस पर आवाज़ की सुविधा जल्द आएगी। तब तक आवाज़ और Ayu के जवाबों के लिए Sva सर्वर ज़रूरी है।", reviewed: false },
  "processing.device.heading": { text: "केवल इस डिवाइस पर चलता है", reviewed: false },
  "processing.device.typed": { text: "टाइप किए गए सवाल", reviewed: false },
  "processing.device.transcript": { text: "ट्रांसक्रिप्ट खुद टाइप करना", reviewed: false },
  "processing.device.review": { text: "जाँच और पुष्टि", reviewed: false },
  "processing.device.reminders": { text: "रिमाइंडर", reviewed: false },
  "processing.device.emergency": { text: "आपातकालीन कार्ड", reviewed: false },
  "processing.device.call": { text: "112 पर कॉल करना", reviewed: false },
  "processing.server.heading": { text: "Sva सर्वर ज़रूरी है", reviewed: false },
  "processing.server.speech": { text: "सर्वर से आवाज़ पहचान और सुनाना", reviewed: false },
  "processing.server.suggestions": { text: "ट्रांसक्रिप्ट से सुझाव", reviewed: false },
  "processing.server.account": { text: "खाता", reviewed: false },
  "processing.server.circle": { text: "देखभाल मंडली", reviewed: false },
  "processing.server.telegram": { text: "Telegram", reviewed: false },
  "processing.saved": { text: "सहेज लिया।", reviewed: false },
  "processing.saveFailed": { text: "सहेजा नहीं जा सका। फिर कोशिश करें।", reviewed: false },
  "processing.status.deviceOnly": { text: "केवल इसी डिवाइस पर। सर्वर से आवाज़ और सुझाव बंद हैं।", reviewed: false },
};
