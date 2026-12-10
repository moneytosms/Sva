import type { FeatureCatalog } from "../../types";
import type { K } from "../en/consultation";

export const hi: FeatureCatalog<K>["hi"] = {
  "consultation.title": { text: "परामर्श", reviewed: false },
  "consultation.answer.checking": { text: "जाँच हो रही है…", reviewed: false },
  "consultation.answer.checkingTranscript": {
    text: "ट्रांसक्रिप्ट की जाँच हो रही है…",
    reviewed: false,
  },
  "consultation.answer.choose": { text: "संभावित उत्तर चुनें", reviewed: false },
  "consultation.answer.confirmDoctor": {
    text: "पुष्टि करें कि डॉक्टर ने यह कहा था",
    reviewed: false,
  },
  "consultation.answer.confirmed": { text: "पुष्टि की गई", reviewed: false },
  "consultation.answer.confirmSpeaker": {
    text: "सहेजने से पहले पुष्टि करें कि यह किसने कहा",
    reviewed: false,
  },
  "consultation.answer.mark": {
    text: "उत्तर दिया गया चिह्नित करें",
    reviewed: false,
  },
  "consultation.answer.none": {
    text: "कोई उत्तर चुना नहीं गया",
    reviewed: false,
  },
  "consultation.answer.notFound": {
    text: "कोई स्पष्ट उत्तर नहीं मिला।",
    reviewed: false,
  },
  "consultation.answer.open": { text: "अभी खुला है", reviewed: false },
  "consultation.answer.quote": {
    text: "ट्रांसक्रिप्ट का उद्धरण",
    reviewed: false,
  },
  "consultation.answer.reopen": { text: "प्रश्न फिर से खोलें", reviewed: false },
  "consultation.answer.speakerConfirmed": {
    text: "इस उत्तर के लिए बोलने वाले की पुष्टि हो गई",
    reviewed: false,
  },
  "consultation.answer.suggested": { text: "सुझाया गया", reviewed: false },
  "consultation.answer.unavailable": {
    text: "अपने-आप मिलान उपलब्ध नहीं है। आप फिर भी ट्रांसक्रिप्ट देख सकते हैं।",
    reviewed: false,
  },
  "consultation.backToTranscripts": {
    text: "ट्रांसक्रिप्ट पर वापस जाएँ",
    reviewed: false,
  },
  "consultation.chooseProfile": {
    text: "पहले एक प्रोफ़ाइल चुनें।",
    reviewed: false,
  },
  "consultation.discard.confirm": {
    one: "यह ट्रांसक्रिप्ट और {count} संशोधन हटाएँ? यह वापस नहीं होगा।",
    other: "यह ट्रांसक्रिप्ट और सभी {count} संशोधन हटाएँ? यह वापस नहीं होगा।",
    reviewed: false,
  },
  "consultation.discard.confirm.no": { text: "रहने दें", reviewed: false },
  "consultation.discard.confirm.yes": { text: "हटाएँ", reviewed: false },
  "consultation.discard.transcript": {
    text: "ट्रांसक्रिप्ट हटाएँ",
    reviewed: false,
  },
  "consultation.edit.cancel": { text: "संपादन रद्द करें", reviewed: false },
  "consultation.edit.save": { text: "संशोधन {n} के रूप में सहेजें", reviewed: false },
  "consultation.edit.speaker": {
    text: "अनुच्छेद {n} का बोलने वाला",
    reviewed: false,
  },
  "consultation.edit.start": { text: "ट्रांसक्रिप्ट संपादित करें", reviewed: false },
  "consultation.edit.text": { text: "अनुच्छेद {n} का पाठ", reviewed: false },
  "consultation.enter.title": {
    text: "एक ट्रांसक्रिप्ट दर्ज करें",
    reviewed: false,
  },
  "consultation.enter.toggle": {
    text: "टाइप करें या डेमो इस्तेमाल करें",
    reviewed: false,
  },
  "consultation.error.discard": {
    text: "यह ट्रांसक्रिप्ट हटाया नहीं जा सका।",
    reviewed: false,
  },
  "consultation.error.emptyParagraph": {
    text: "एक अनुच्छेद खाली है। पाठ जोड़ें, या मूल शब्द रखें।",
    reviewed: false,
  },
  "consultation.error.load": {
    text: "यह ट्रांसक्रिप्ट लोड नहीं हो सका।",
    reviewed: false,
  },
  "consultation.error.save": {
    text: "यह संशोधन सहेजा नहीं जा सका। आपके बदलाव अब भी यहीं हैं।",
    reviewed: false,
  },
  "consultation.form.addError": {
    text: "ट्रांसक्रिप्ट नहीं जोड़ा जा सका। कुछ भी सहेजा नहीं गया।",
    reviewed: false,
  },
  "consultation.form.demoLabel": { text: "डेमो परामर्श", reviewed: false },
  "consultation.form.language": {
    text: "ट्रांसक्रिप्ट की भाषा",
    reviewed: false,
  },
  "consultation.form.source": { text: "स्रोत", reviewed: false },
  "consultation.form.sourceDemo": {
    text: "उदाहरण परामर्श",
    reviewed: false,
  },
  "consultation.form.sourceTyped": {
    text: "जो कहा गया वह टाइप करें या चिपकाएँ",
    reviewed: false,
  },
  "consultation.form.submit": { text: "ट्रांसक्रिप्ट जोड़ें", reviewed: false },
  "consultation.form.transcript": { text: "ट्रांसक्रिप्ट", reviewed: false },
  "consultation.goToToday": { text: "आज पर जाएँ", reviewed: false },
  "consultation.group.followUp": { text: "फ़ॉलो-अप", reviewed: false },
  "consultation.group.medicineCourse": {
    text: "दवा का कोर्स",
    reviewed: false,
  },
  "consultation.group.medicines": { text: "दवाएँ", reviewed: false },
  "consultation.group.nextSteps": { text: "अगले कदम", reviewed: false },
  "consultation.group.testToArrange": {
    text: "करवाने वाला टेस्ट",
    reviewed: false,
  },
  "consultation.item.followUp": { text: "फ़ॉलो-अप", reviewed: false },
  "consultation.item.measurement": { text: "माप का काम", reviewed: false },
  "consultation.item.medicine": { text: "दवा", reviewed: false },
  "consultation.item.note": { text: "नोट", reviewed: false },
  "consultation.keep.label": { text: "इस डिवाइस पर रखें", reviewed: false },
  "consultation.keep.offHint": {
    text: "बंद: पेज रीलोड करने या छोड़ने पर हट जाएगा।",
    reviewed: false,
  },
  "consultation.keep.onHint": {
    text: "आपके हटाने तक इस प्रोफ़ाइल के लिए सहेजा रहेगा। एन्क्रिप्टेड नहीं है।",
    reviewed: false,
  },
  "consultation.loadError": {
    text: "ट्रांसक्रिप्ट लोड नहीं हो सके।",
    reviewed: false,
  },
  "consultation.loading": { text: "लोड हो रहा है।", reviewed: false },
  "consultation.more.toggle": { text: "एक और आइटम जोड़ें", reviewed: false },
  "consultation.question.add": { text: "प्रश्न जोड़ें", reviewed: false },
  "consultation.question.back": {
    text: "परामर्श पर वापस जाएँ",
    reviewed: false,
  },
  "consultation.question.cancel": {
    text: "रिकॉर्डिंग रद्द करें",
    reviewed: false,
  },
  "consultation.question.full": {
    text: "{max} प्रश्न जोड़े गए।",
    reviewed: false,
  },
  "consultation.question.notice.added": {
    text: "प्रश्न सहेजा गया।",
    reviewed: false,
  },
  "consultation.question.notice.canceled": {
    text: "रिकॉर्डिंग रद्द की गई।",
    reviewed: false,
  },
  "consultation.question.notice.heard": {
    text: "लिखा गया प्रश्न जाँचें, फिर जोड़ें।",
    reviewed: false,
  },
  "consultation.question.notice.removed": {
    text: "प्रश्न हटाया गया।",
    reviewed: false,
  },
  "consultation.question.notice.saveFailed": {
    text: "बदलाव सहेजा नहीं जा सका। फिर से कोशिश करें।",
    reviewed: false,
  },
  "consultation.question.notice.transcribeFailed": {
    text: "प्रश्न को लिखा नहीं जा सका। फिर कोशिश करें या टाइप करें।",
    reviewed: false,
  },
  "consultation.question.notice.tryShorter": {
    text: "छोटा प्रश्न आज़माएँ, या यहाँ टाइप करें।",
    reviewed: false,
  },
  "consultation.question.paused": {
    text: "रिकॉर्डिंग रुकी हुई है।",
    reviewed: false,
  },
  "consultation.question.preparing": {
    text: "आपका प्रश्न तैयार हो रहा है।",
    reviewed: false,
  },
  "consultation.question.recording": {
    text: "आपका प्रश्न रिकॉर्ड हो रहा है।",
    reviewed: false,
  },
  "consultation.question.remove": { text: "हटाएँ", reviewed: false },
  "consultation.question.removeAria": {
    text: "प्रश्न {n} हटाएँ",
    reviewed: false,
  },
  "consultation.question.saving": { text: "सहेजा जा रहा है…", reviewed: false },
  "consultation.question.speak": {
    text: "{language} में प्रश्न बोलें",
    reviewed: false,
  },
  "consultation.question.speechHint": {
    text: "अगर आप बोलते हैं, तो उसे लिखने के लिए Sva स्पीच सेवा को रिकॉर्डिंग भेजी जाएगी।",
    reviewed: false,
  },
  "consultation.question.stop": { text: "रोकें और प्रश्न लिखें", reviewed: false },
  "consultation.question.title": {
    text: "डॉक्टर के लिए प्रश्न",
    reviewed: false,
  },
  "consultation.question.yours": { text: "आपका प्रश्न", reviewed: false },
  "consultation.record.again": { text: "फिर से रिकॉर्ड करें", reviewed: false },
  "consultation.record.announce.attesting": {
    text: "रिकॉर्ड करने से पहले पुष्टि करें कि सभी सहमत हैं।",
    reviewed: false,
  },
  "consultation.record.announce.cancelled": {
    text: "रिकॉर्डिंग रद्द की गई। ऑडियो हटा दिया गया।",
    reviewed: false,
  },
  "consultation.record.announce.done": {
    text: "ट्रांसक्रिप्ट तैयार है।",
    reviewed: false,
  },
  "consultation.record.announce.error": {
    text: "रिकॉर्डिंग रुक गई। संदेश देखें।",
    reviewed: false,
  },
  "consultation.record.announce.listening": {
    text: "रिकॉर्ड हो रहा है।",
    reviewed: false,
  },
  "consultation.record.announce.paused": {
    text: "रिकॉर्डिंग रुकी हुई है।",
    reviewed: false,
  },
  "consultation.record.announce.requesting": {
    text: "माइक्रोफ़ोन की अनुमति का इंतज़ार है।",
    reviewed: false,
  },
  "consultation.record.announce.stopping": {
    text: "रिकॉर्डिंग रुक गई। आपका ट्रांसक्रिप्ट तैयार हो रहा है।",
    reviewed: false,
  },
  "consultation.record.announce.transcribing": {
    text: "आपका ट्रांसक्रिप्ट तैयार हो रहा है।",
    reviewed: false,
  },
  "consultation.record.cancel": { text: "रद्द करें", reviewed: false },
  "consultation.record.cancelAria": {
    text: "रद्द करें और ऑडियो हटाएँ",
    reviewed: false,
  },
  "consultation.record.checkAgain": { text: "फिर से जाँचें", reviewed: false },
  "consultation.record.checking": {
    text: "बोलने की पहचान जाँची जा रही है।",
    reviewed: false,
  },
  "consultation.record.consent.audio": { text: "ऑडियो", reviewed: false },
  "consultation.record.consent.audioValue": {
    text: "इस पेज की मेमोरी में रहता है, ट्रांसक्रिप्शन के बाद हटा दिया जाता है। कभी सहेजा नहीं जाता।",
    reviewed: false,
  },
  "consultation.record.consent.close": { text: "रद्द करें", reviewed: false },
  "consultation.record.consent.demoNote": {
    text: "आपकी पुष्टि के बाद ही माइक्रोफ़ोन की अनुमति माँगी जाएगी। यह एक डेमो सहमति रिकॉर्ड है, कानूनी प्रमाण नहीं।",
    reviewed: false,
  },
  "consultation.record.consent.destination": {
    text: "ऑडियो कहाँ जाता है",
    reviewed: false,
  },
  "consultation.record.consent.destinationCloud": {
    text: "एक बार Sarvam क्लाउड (Sarvam AI, भारत) को भेजा जाता है। किसी और सेवा को नहीं।",
    reviewed: false,
  },
  "consultation.record.consent.destinationLocal": {
    text: "एक बार Sva स्पीच सेवा को भेजा जाता है। किसी और सेवा को नहीं।",
    reviewed: false,
  },
  "consultation.record.consent.eyebrow": {
    text: "रिकॉर्ड करने से पहले",
    reviewed: false,
  },
  "consultation.record.consent.heading": {
    text: "क्या यहाँ मौजूद सभी लोग रिकॉर्ड होने के लिए सहमत हैं?",
    reviewed: false,
  },
  "consultation.record.consent.keepLabel": {
    text: "ट्रांसक्रिप्ट इस डिवाइस पर रखें",
    reviewed: false,
  },
  "consultation.record.consent.language": {
    text: "इस मुलाकात में बोली गई भाषा",
    reviewed: false,
  },
  "consultation.record.consent.limit": { text: "सीमा", reviewed: false },
  "consultation.record.consent.limitValue": {
    text: "2:00, फिर रुककर ट्रांसक्रिप्ट बनेगा",
    reviewed: false,
  },
  "consultation.record.consent.notNow": { text: "अभी नहीं", reviewed: false },
  "consultation.record.consent.profile": { text: "प्रोफ़ाइल", reviewed: false },
  "consultation.record.consent.purpose": { text: "उद्देश्य", reviewed: false },
  "consultation.record.consent.purposeValue": {
    text: "आपके देखने और संपादित करने के लिए एक ट्रांसक्रिप्ट",
    reviewed: false,
  },
  "consultation.record.consent.start": {
    text: "सभी सहमत हैं, रिकॉर्डिंग शुरू करें",
    reviewed: false,
  },
  "consultation.record.discardAgain": {
    text: "हटाकर फिर से रिकॉर्ड करें",
    reviewed: false,
  },
  "consultation.record.failure.denied": {
    text: "माइक्रोफ़ोन की पहुँच रोकी गई है। रिकॉर्ड करने के लिए ब्राउज़र की साइट सेटिंग में इस साइट के लिए माइक्रोफ़ोन चालू करें, फिर फिर से रिकॉर्ड करें चुनें। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.invalidReply": {
    text: "Sva ने अप्रत्याशित जवाब भेजा। कुछ भी नहीं खुला।",
    reviewed: false,
  },
  "consultation.record.failure.noMic": {
    text: "काम करता माइक्रोफ़ोन नहीं मिला। जाँचें कि एक जुड़ा है और कोई दूसरा ऐप उसे इस्तेमाल नहीं कर रहा। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.noSpeech": {
    text: "रिकॉर्डिंग में कोई आवाज़ नहीं सुनाई दी। ऑडियो हटा दिया गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.recorder": {
    text: "रिकॉर्डिंग विफल रही और कुछ भी नहीं रखा गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.rejected": {
    text: "Sva इस रिकॉर्डिंग का उपयोग नहीं कर सका। ऑडियो हटा दिया गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.tooLarge": {
    text: "रिकॉर्डिंग बहुत बड़ी हो गई और हटा दी गई। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.tooLong": {
    text: "रिकॉर्डिंग 2 मिनट से लंबी थी और हटा दी गई। छोटी क्लिप रिकॉर्ड करें। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.failure.unavailable": {
    text: "वॉइस प्रोसेसिंग उपलब्ध नहीं है। आपके सहेजे गए रिकॉर्ड अब भी इसी डिवाइस पर हैं।",
    reviewed: false,
  },
  "consultation.record.failure.unsupported": {
    text: "यह ब्राउज़र यहाँ ऑडियो रिकॉर्ड नहीं कर सकता। रिकॉर्डिंग के लिए सुरक्षित कनेक्शन पर नया ब्राउज़र चाहिए। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.openFailed": {
    text: "ट्रांसक्रिप्ट नहीं खुल सका। कुछ भी नहीं सहेजा गया।",
    reviewed: false,
  },
  "consultation.record.openInvalid": {
    text: "ट्रांसक्रिप्ट नहीं खोला जा सका। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.pause": { text: "रोकें", reviewed: false },
  "consultation.record.prepareQuestions": {
    text: "डॉक्टर के लिए प्रश्न तैयार करें",
    reviewed: false,
  },
  "consultation.record.questionsCount": {
    text: "डॉक्टर के लिए प्रश्न ({n})",
    reviewed: false,
  },
  "consultation.record.resume": { text: "फिर शुरू करें", reviewed: false },
  "consultation.record.start": { text: "रिकॉर्डिंग शुरू करें", reviewed: false },
  "consultation.record.status.autoStopped": {
    text: "2:00 की सीमा पर रिकॉर्डिंग रुक गई। इसमें 2 मिनट तक लग सकते हैं।",
    reviewed: false,
  },
  "consultation.record.status.left": {
    text: "{left} बाकी। रिकॉर्डिंग खत्म होने पर आपका ट्रांसक्रिप्ट दिखेगा।",
    reviewed: false,
  },
  "consultation.record.status.limitOf": {
    text: "{limit} में",
    reviewed: false,
  },
  "consultation.record.status.paused": {
    text: "रिकॉर्डिंग रुकी हुई है",
    reviewed: false,
  },
  "consultation.record.status.preparing": {
    text: "आपका ट्रांसक्रिप्ट तैयार हो रहा है",
    reviewed: false,
  },
  "consultation.record.status.recording": {
    text: "रिकॉर्ड हो रहा है",
    reviewed: false,
  },
  "consultation.record.status.takeUp": {
    text: "इसमें 2 मिनट तक लग सकते हैं।",
    reviewed: false,
  },
  "consultation.record.status.waiting": {
    text: "माइक्रोफ़ोन की अनुमति का इंतज़ार है",
    reviewed: false,
  },
  "consultation.record.stop": {
    text: "रोकें और ट्रांसक्रिप्ट बनाएँ",
    reviewed: false,
  },
  "consultation.record.sttOff": {
    text: "बोलने की पहचान अभी उपलब्ध नहीं है, इसलिए रिकॉर्डिंग बंद है। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.sttOffWith": {
    text: "बोलने की पहचान अभी उपलब्ध नहीं है, इसलिए रिकॉर्डिंग बंद है। {status} ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: false,
  },
  "consultation.record.title": { text: "परामर्श रिकॉर्ड करें", reviewed: false },
  "consultation.record.tryAgain": { text: "फिर कोशिश करें", reviewed: false },
  "consultation.retention.discarded": {
    text: "नहीं रखा गया: पेज रीलोड करने या छोड़ने पर हट जाएगा",
    reviewed: false,
  },
  "consultation.retention.kept": {
    text: "इस डिवाइस पर रखा गया है, एन्क्रिप्टेड नहीं है",
    reviewed: false,
  },
  "consultation.review.count": {
    one: "{count} आइटम देखें",
    other: "{count} आइटम देखें",
    reviewed: false,
  },
  "consultation.review.followUpNext": {
    text: "अगला फ़ॉलो-अप देखें",
    reviewed: false,
  },
  "consultation.review.medicine": { text: "दवा देखें", reviewed: false },
  "consultation.review.needed": {
    text: "आपकी समीक्षा ज़रूरी है",
    reviewed: false,
  },
  "consultation.review.overview": { text: "सारांश", reviewed: false },
  "consultation.review.play": { text: "प्रश्न चलाएँ", reviewed: false },
  "consultation.review.questionsTitle": { text: "आपके प्रश्न", reviewed: false },
  "consultation.review.readAloud": {
    text: "मेरा प्रश्न ज़ोर से पढ़ें",
    reviewed: false,
  },
  "consultation.review.stopReading": { text: "पढ़ना रोकें", reviewed: false },
  "consultation.review.tabsAria": { text: "समीक्षा अनुभाग", reviewed: false },
  "consultation.review.title": { text: "मुलाकात की समीक्षा", reviewed: false },
  "consultation.review.updateFailed": {
    text: "वह प्रश्न अपडेट नहीं हो सका। ट्रांसक्रिप्ट फिर से खोलकर कोशिश करें।",
    reviewed: false,
  },
  "consultation.revision": { text: "संशोधन {n}", reviewed: false },
  "consultation.revision.history": { text: "संशोधन इतिहास", reviewed: false },
  "consultation.revision.meta": {
    text: "संशोधन {latest} में से {shown} · सहेजा गया {time}",
    reviewed: false,
  },
  "consultation.revision.metaOriginal": {
    text: "संशोधन {latest} में से {shown} · मूल स्रोत · सहेजा गया {time}",
    reviewed: false,
  },
  "consultation.revision.original": {
    text: "संशोधन {n} · मूल",
    reviewed: false,
  },
  "consultation.saved.delete": { text: "यह परामर्श हटाएँ", reviewed: false },
  "consultation.saved.empty": {
    text: "{name} के लिए अभी कोई सहेजा गया ट्रांसक्रिप्ट नहीं है। एक जोड़ते समय “इस डिवाइस पर रखें” चालू करें।",
    reviewed: false,
  },
  "consultation.saved.meta": {
    text: "{retention} · अपडेट किया गया {time}",
    reviewed: false,
  },
  "consultation.saved.title": { text: "सहेजे गए ट्रांसक्रिप्ट", reviewed: false },
  "consultation.source.cloud": {
    text: "रिकॉर्डिंग, Sarvam (क्लाउड) द्वारा ट्रांसक्रिप्ट की गई",
    reviewed: false,
  },
  "consultation.source.fixture": {
    text: "उदाहरण परामर्श",
    reviewed: false,
  },
  "consultation.source.local": {
    text: "रिकॉर्डिंग, Sva द्वारा ट्रांसक्रिप्ट की गई",
    reviewed: false,
  },
  "consultation.source.manual": { text: "हाथ से दर्ज", reviewed: false },
  "consultation.speaker.doctor": { text: "डॉक्टर", reviewed: false },
  "consultation.speaker.labeled": {
    text: "{who} (आपके द्वारा चिह्नित)",
    reviewed: false,
  },
  "consultation.speaker.patient": { text: "मरीज़", reviewed: false },
  "consultation.speaker.unknown": { text: "अज्ञात वक्ता", reviewed: false },
  "consultation.storageUnavailable": {
    text: "इस ब्राउज़र में लोकल स्टोरेज नहीं खुल सका। सामान्य (निजी नहीं) विंडो आज़माएँ।",
    reviewed: false,
  },
  "consultation.summary.added": {
    text: "चेकलिस्ट में जोड़ा गया",
    reviewed: false,
  },
  "consultation.summary.confirm": { text: "पुष्टि करें और जोड़ें", reviewed: false },
  "consultation.summary.confirmAria": {
    text: "डॉक्टर का निर्देश पुष्टि करें और जोड़ें: {text}",
    reviewed: false,
  },
  "consultation.summary.confirmSpeaker": {
    text: "सहेजने से पहले पुष्टि करें कि यह किसने कहा",
    reviewed: false,
  },
  "consultation.summary.finding": {
    text: "मुख्य उद्धरण खोजे जा रहे हैं…",
    reviewed: false,
  },
  "consultation.summary.none": {
    text: "कोई स्पष्ट मुख्य बातें नहीं मिलीं।",
    reviewed: false,
  },
  "consultation.summary.openTranscript": {
    text: "ट्रांसक्रिप्ट खोलें",
    reviewed: false,
  },
  "consultation.summary.taskFailed": {
    text: "काम नहीं जोड़ा जा सका। मुलाकातों में अपनी चेकलिस्ट देखें।",
    reviewed: false,
  },
  "consultation.summary.taskSaved": {
    text: "काम “अगली मुलाकात से पहले” में जोड़ा गया।",
    reviewed: false,
  },
  "consultation.summary.tasksHint": {
    text: "पुष्टि करें कि डॉक्टर ने ये ठीक-ठीक शब्द आपकी चेकलिस्ट में जोड़ने का निर्देश दिया था।",
    reviewed: false,
  },
  "consultation.summary.tasksTitle": {
    text: "अगली मुलाकात के लिए सुझाए गए काम",
    reviewed: false,
  },
  "consultation.summary.title": { text: "मुलाकात का सारांश", reviewed: false },
  "consultation.summary.unavailable": {
    text: "सारांश उपलब्ध नहीं है। आप फिर भी ट्रांसक्रिप्ट खोल सकते हैं।",
    reviewed: false,
  },
  "consultation.task.added": {
    text: "काम “अगली मुलाकात से पहले” में जोड़ा गया।",
    reviewed: false,
  },
  "consultation.task.addSelected": {
    text: "चुने गए शब्द मुलाकात की चेकलिस्ट में जोड़ें",
    reviewed: false,
  },
  "consultation.task.failed": {
    text: "काम नहीं जोड़ा जा सका। मुलाकातों की सूची देखें।",
    reviewed: false,
  },
  "consultation.task.select": {
    text: "“डॉक्टर” चिह्नित एक अनुच्छेद से अधिकतम 300 अक्षर चुनें।",
    reviewed: false,
  },
  "consultation.transcript.backLatest": {
    text: "नवीनतम संशोधन पर वापस जाएँ",
    reviewed: false,
  },
  "consultation.transcript.loading": {
    text: "ट्रांसक्रिप्ट लोड हो रहा है।",
    reviewed: false,
  },
  "consultation.transcript.title": { text: "ट्रांसक्रिप्ट", reviewed: false },
};
