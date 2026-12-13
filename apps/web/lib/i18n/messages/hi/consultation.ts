import type { FeatureCatalog } from "../../types";
import type { K } from "../en/consultation";

export const hi: FeatureCatalog<K>["hi"] = {
  "consultation.title": { text: "परामर्श", reviewed: true },
  "consultation.answer.checking": { text: "जाँच हो रही है…", reviewed: true },
  "consultation.answer.checkingTranscript": {
    text: "ट्रांसक्रिप्ट की जाँच हो रही है…",
    reviewed: true,
  },
  "consultation.answer.choose": { text: "संभावित उत्तर चुनें", reviewed: true },
  "consultation.answer.confirmDoctor": {
    text: "पुष्टि करें कि डॉक्टर ने यह कहा था",
    reviewed: true,
  },
  "consultation.answer.confirmed": { text: "पुष्टि की गई", reviewed: true },
  "consultation.answer.confirmSpeaker": {
    text: "सहेजने से पहले पुष्टि करें कि यह किसने कहा",
    reviewed: true,
  },
  "consultation.answer.mark": {
    text: "उत्तर दिया गया चिह्नित करें",
    reviewed: true,
  },
  "consultation.answer.none": {
    text: "कोई उत्तर चुना नहीं गया",
    reviewed: true,
  },
  "consultation.answer.notFound": {
    text: "कोई स्पष्ट उत्तर नहीं मिला।",
    reviewed: true,
  },
  "consultation.answer.open": { text: "अभी खुला है", reviewed: true },
  "consultation.answer.quote": {
    text: "ट्रांसक्रिप्ट का उद्धरण",
    reviewed: true,
  },
  "consultation.answer.reopen": { text: "प्रश्न फिर से खोलें", reviewed: true },
  "consultation.answer.speakerConfirmed": {
    text: "इस उत्तर के लिए बोलने वाले की पुष्टि हो गई",
    reviewed: true,
  },
  "consultation.answer.suggested": { text: "सुझाया गया", reviewed: true },
  "consultation.answer.unavailable": {
    text: "अपने-आप मिलान उपलब्ध नहीं है। आप फिर भी ट्रांसक्रिप्ट देख सकते हैं।",
    reviewed: true,
  },
  "consultation.backToTranscripts": {
    text: "ट्रांसक्रिप्ट पर वापस जाएँ",
    reviewed: true,
  },
  "consultation.chooseProfile": {
    text: "पहले एक प्रोफ़ाइल चुनें।",
    reviewed: true,
  },
  "consultation.discard.confirm": {
    one: "यह ट्रांसक्रिप्ट और {count} संशोधन हटाएँ? यह वापस नहीं होगा।",
    other: "यह ट्रांसक्रिप्ट और सभी {count} संशोधन हटाएँ? यह वापस नहीं होगा।",
    reviewed: true,
  },
  "consultation.discard.confirm.no": { text: "रहने दें", reviewed: true },
  "consultation.discard.confirm.yes": { text: "हटाएँ", reviewed: true },
  "consultation.discard.transcript": {
    text: "ट्रांसक्रिप्ट हटाएँ",
    reviewed: true,
  },
  "consultation.edit.cancel": { text: "संपादन रद्द करें", reviewed: true },
  "consultation.edit.save": { text: "संशोधन {n} के रूप में सहेजें", reviewed: true },
  "consultation.edit.speaker": {
    text: "अनुच्छेद {n} का बोलने वाला",
    reviewed: true,
  },
  "consultation.edit.start": { text: "ट्रांसक्रिप्ट संपादित करें", reviewed: true },
  "consultation.edit.text": { text: "अनुच्छेद {n} का पाठ", reviewed: true },
  "consultation.enter.title": {
    text: "एक ट्रांसक्रिप्ट दर्ज करें",
    reviewed: true,
  },
  "consultation.enter.toggle": {
    text: "टाइप करें या डेमो इस्तेमाल करें",
    reviewed: true,
  },
  "consultation.error.discard": {
    text: "यह ट्रांसक्रिप्ट हटाया नहीं जा सका।",
    reviewed: true,
  },
  "consultation.error.emptyParagraph": {
    text: "एक अनुच्छेद खाली है। पाठ जोड़ें, या मूल शब्द रखें।",
    reviewed: true,
  },
  "consultation.error.load": {
    text: "यह ट्रांसक्रिप्ट लोड नहीं हो सका।",
    reviewed: true,
  },
  "consultation.error.save": {
    text: "यह संशोधन सहेजा नहीं जा सका। आपके बदलाव अब भी यहीं हैं।",
    reviewed: true,
  },
  "consultation.form.addError": {
    text: "ट्रांसक्रिप्ट नहीं जोड़ा जा सका। कुछ भी सहेजा नहीं गया।",
    reviewed: true,
  },
  "consultation.form.demoLabel": { text: "डेमो परामर्श", reviewed: true },
  "consultation.form.language": {
    text: "ट्रांसक्रिप्ट की भाषा",
    reviewed: true,
  },
  "consultation.form.source": { text: "स्रोत", reviewed: true },
  "consultation.form.sourceDemo": {
    text: "उदाहरण परामर्श",
    reviewed: true,
  },
  "consultation.form.sourceTyped": {
    text: "जो कहा गया वह टाइप करें या चिपकाएँ",
    reviewed: true,
  },
  "consultation.form.submit": { text: "ट्रांसक्रिप्ट जोड़ें", reviewed: true },
  "consultation.form.transcript": { text: "ट्रांसक्रिप्ट", reviewed: true },
  "consultation.goToToday": { text: "आज पर जाएँ", reviewed: true },
  "consultation.group.followUp": { text: "फ़ॉलो-अप", reviewed: true },
  "consultation.group.medicineCourse": {
    text: "दवा का कोर्स",
    reviewed: true,
  },
  "consultation.group.medicines": { text: "दवाएँ", reviewed: true },
  "consultation.group.nextSteps": { text: "अगले कदम", reviewed: true },
  "consultation.group.testToArrange": {
    text: "करवाने वाला टेस्ट",
    reviewed: true,
  },
  "consultation.item.followUp": { text: "फ़ॉलो-अप", reviewed: true },
  "consultation.item.measurement": { text: "माप का काम", reviewed: true },
  "consultation.item.medicine": { text: "दवा", reviewed: true },
  "consultation.item.note": { text: "नोट", reviewed: true },
  "consultation.keep.label": { text: "इस डिवाइस पर रखें", reviewed: true },
  "consultation.keep.offHint": {
    text: "बंद: पेज रीलोड करने या छोड़ने पर हट जाएगा।",
    reviewed: true,
  },
  "consultation.keep.onHint": {
    text: "आपके हटाने तक इस प्रोफ़ाइल के लिए सहेजा रहेगा। एन्क्रिप्टेड नहीं है।",
    reviewed: true,
  },
  "consultation.loadError": {
    text: "ट्रांसक्रिप्ट लोड नहीं हो सके।",
    reviewed: true,
  },
  "consultation.loading": { text: "लोड हो रहा है।", reviewed: true },
  "consultation.more.toggle": { text: "एक और आइटम जोड़ें", reviewed: true },
  "consultation.question.add": { text: "प्रश्न जोड़ें", reviewed: true },
  "consultation.question.back": {
    text: "परामर्श पर वापस जाएँ",
    reviewed: true,
  },
  "consultation.question.cancel": {
    text: "रिकॉर्डिंग रद्द करें",
    reviewed: true,
  },
  "consultation.question.full": {
    text: "{max} प्रश्न जोड़े गए।",
    reviewed: true,
  },
  "consultation.question.notice.added": {
    text: "प्रश्न सहेजा गया।",
    reviewed: true,
  },
  "consultation.question.notice.canceled": {
    text: "रिकॉर्डिंग रद्द की गई।",
    reviewed: true,
  },
  "consultation.question.notice.heard": {
    text: "लिखा गया प्रश्न जाँचें, फिर जोड़ें।",
    reviewed: true,
  },
  "consultation.question.notice.removed": {
    text: "प्रश्न हटाया गया।",
    reviewed: true,
  },
  "consultation.question.notice.saveFailed": {
    text: "बदलाव सहेजा नहीं जा सका। फिर से कोशिश करें।",
    reviewed: true,
  },
  "consultation.question.notice.transcribeFailed": {
    text: "प्रश्न को लिखा नहीं जा सका। फिर कोशिश करें या टाइप करें।",
    reviewed: true,
  },
  "consultation.question.notice.tryShorter": {
    text: "छोटा प्रश्न आज़माएँ, या यहाँ टाइप करें।",
    reviewed: true,
  },
  "consultation.question.paused": {
    text: "रिकॉर्डिंग रुकी हुई है।",
    reviewed: true,
  },
  "consultation.question.preparing": {
    text: "आपका प्रश्न तैयार हो रहा है।",
    reviewed: true,
  },
  "consultation.question.recording": {
    text: "आपका प्रश्न रिकॉर्ड हो रहा है।",
    reviewed: true,
  },
  "consultation.question.remove": { text: "हटाएँ", reviewed: true },
  "consultation.question.removeAria": {
    text: "प्रश्न {n} हटाएँ",
    reviewed: true,
  },
  "consultation.question.saving": { text: "सहेजा जा रहा है…", reviewed: true },
  "consultation.question.speak": {
    text: "{language} में प्रश्न बोलें",
    reviewed: true,
  },
  "consultation.question.speechHint": {
    text: "अगर आप बोलते हैं, तो उसे लिखने के लिए Sva स्पीच सेवा को रिकॉर्डिंग भेजी जाएगी।",
    reviewed: true,
  },
  "consultation.question.stop": { text: "रोकें और प्रश्न लिखें", reviewed: true },
  "consultation.question.title": {
    text: "डॉक्टर के लिए प्रश्न",
    reviewed: true,
  },
  "consultation.question.yours": { text: "आपका प्रश्न", reviewed: true },
  "consultation.record.again": { text: "फिर से रिकॉर्ड करें", reviewed: true },
  "consultation.record.announce.attesting": {
    text: "रिकॉर्ड करने से पहले पुष्टि करें कि सभी सहमत हैं।",
    reviewed: true,
  },
  "consultation.record.announce.cancelled": {
    text: "रिकॉर्डिंग रद्द की गई। ऑडियो हटा दिया गया।",
    reviewed: true,
  },
  "consultation.record.announce.done": {
    text: "ट्रांसक्रिप्ट तैयार है।",
    reviewed: true,
  },
  "consultation.record.announce.error": {
    text: "रिकॉर्डिंग रुक गई। संदेश देखें।",
    reviewed: true,
  },
  "consultation.record.announce.listening": {
    text: "रिकॉर्ड हो रहा है।",
    reviewed: true,
  },
  "consultation.record.announce.paused": {
    text: "रिकॉर्डिंग रुकी हुई है।",
    reviewed: true,
  },
  "consultation.record.announce.requesting": {
    text: "माइक्रोफ़ोन की अनुमति का इंतज़ार है।",
    reviewed: true,
  },
  "consultation.record.announce.stopping": {
    text: "रिकॉर्डिंग रुक गई। आपका ट्रांसक्रिप्ट तैयार हो रहा है।",
    reviewed: true,
  },
  "consultation.record.announce.transcribing": {
    text: "आपका ट्रांसक्रिप्ट तैयार हो रहा है।",
    reviewed: true,
  },
  "consultation.record.cancel": { text: "रद्द करें", reviewed: true },
  "consultation.record.cancelAria": {
    text: "रद्द करें और ऑडियो हटाएँ",
    reviewed: true,
  },
  "consultation.record.checkAgain": { text: "फिर से जाँचें", reviewed: true },
  "consultation.record.checking": {
    text: "बोलने की पहचान जाँची जा रही है।",
    reviewed: true,
  },
  "consultation.record.consent.audio": { text: "ऑडियो", reviewed: true },
  "consultation.record.consent.audioValue": {
    text: "इस पेज की मेमोरी में रहता है, ट्रांसक्रिप्शन के बाद हटा दिया जाता है। कभी सहेजा नहीं जाता।",
    reviewed: true,
  },
  "consultation.record.consent.close": { text: "रद्द करें", reviewed: true },
  "consultation.record.consent.demoNote": {
    text: "आपकी पुष्टि के बाद ही माइक्रोफ़ोन की अनुमति माँगी जाएगी। यह एक डेमो सहमति रिकॉर्ड है, कानूनी प्रमाण नहीं।",
    reviewed: true,
  },
  "consultation.record.consent.destination": {
    text: "ऑडियो कहाँ जाता है",
    reviewed: true,
  },
  "consultation.record.consent.destinationCloud": {
    text: "एक बार Sarvam क्लाउड (Sarvam AI, भारत) को भेजा जाता है। किसी और सेवा को नहीं।",
    reviewed: true,
  },
  "consultation.record.consent.destinationLocal": {
    text: "एक बार Sva स्पीच सेवा को भेजा जाता है। किसी और सेवा को नहीं।",
    reviewed: true,
  },
  "consultation.record.consent.eyebrow": {
    text: "रिकॉर्ड करने से पहले",
    reviewed: true,
  },
  "consultation.record.consent.heading": {
    text: "क्या यहाँ मौजूद सभी लोग रिकॉर्ड होने के लिए सहमत हैं?",
    reviewed: true,
  },
  "consultation.record.consent.keepLabel": {
    text: "ट्रांसक्रिप्ट इस डिवाइस पर रखें",
    reviewed: true,
  },
  "consultation.record.consent.language": {
    text: "इस मुलाकात में बोली गई भाषा",
    reviewed: true,
  },
  "consultation.record.consent.limit": { text: "सीमा", reviewed: true },
  "consultation.record.consent.limitValue": {
    text: "2:00, फिर रुककर ट्रांसक्रिप्ट बनेगा",
    reviewed: true,
  },
  "consultation.record.consent.notNow": { text: "अभी नहीं", reviewed: true },
  "consultation.record.consent.profile": { text: "प्रोफ़ाइल", reviewed: true },
  "consultation.record.consent.purpose": { text: "उद्देश्य", reviewed: true },
  "consultation.record.consent.purposeValue": {
    text: "आपके देखने और संपादित करने के लिए एक ट्रांसक्रिप्ट",
    reviewed: true,
  },
  "consultation.record.consent.start": {
    text: "सभी सहमत हैं, रिकॉर्डिंग शुरू करें",
    reviewed: true,
  },
  "consultation.record.discardAgain": {
    text: "हटाकर फिर से रिकॉर्ड करें",
    reviewed: true,
  },
  "consultation.record.failure.denied": {
    text: "माइक्रोफ़ोन की पहुँच रोकी गई है। रिकॉर्ड करने के लिए ब्राउज़र की साइट सेटिंग में इस साइट के लिए माइक्रोफ़ोन चालू करें, फिर फिर से रिकॉर्ड करें चुनें। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.invalidReply": {
    text: "Sva ने अप्रत्याशित जवाब भेजा। कुछ भी नहीं खुला।",
    reviewed: true,
  },
  "consultation.record.failure.noMic": {
    text: "काम करता माइक्रोफ़ोन नहीं मिला। जाँचें कि एक जुड़ा है और कोई दूसरा ऐप उसे इस्तेमाल नहीं कर रहा। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.noSpeech": {
    text: "रिकॉर्डिंग में कोई आवाज़ नहीं सुनाई दी। ऑडियो हटा दिया गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.recorder": {
    text: "रिकॉर्डिंग विफल रही और कुछ भी नहीं रखा गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.rejected": {
    text: "Sva इस रिकॉर्डिंग का उपयोग नहीं कर सका। ऑडियो हटा दिया गया। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.tooLarge": {
    text: "रिकॉर्डिंग बहुत बड़ी हो गई और हटा दी गई। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.tooLong": {
    text: "रिकॉर्डिंग 2 मिनट से लंबी थी और हटा दी गई। छोटी क्लिप रिकॉर्ड करें। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.failure.unavailable": {
    text: "वॉइस प्रोसेसिंग उपलब्ध नहीं है। आपके सहेजे गए रिकॉर्ड अब भी इसी डिवाइस पर हैं।",
    reviewed: true,
  },
  "consultation.record.failure.unsupported": {
    text: "यह ब्राउज़र यहाँ ऑडियो रिकॉर्ड नहीं कर सकता। रिकॉर्डिंग के लिए सुरक्षित कनेक्शन पर नया ब्राउज़र चाहिए। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.openFailed": {
    text: "ट्रांसक्रिप्ट नहीं खुल सका। कुछ भी नहीं सहेजा गया।",
    reviewed: true,
  },
  "consultation.record.openInvalid": {
    text: "ट्रांसक्रिप्ट नहीं खोला जा सका। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.pause": { text: "रोकें", reviewed: true },
  "consultation.record.prepareQuestions": {
    text: "डॉक्टर के लिए प्रश्न तैयार करें",
    reviewed: true,
  },
  "consultation.record.questionsCount": {
    text: "डॉक्टर के लिए प्रश्न ({n})",
    reviewed: true,
  },
  "consultation.record.resume": { text: "फिर शुरू करें", reviewed: true },
  "consultation.record.start": { text: "रिकॉर्डिंग शुरू करें", reviewed: true },
  "consultation.record.status.autoStopped": {
    text: "2:00 की सीमा पर रिकॉर्डिंग रुक गई। इसमें 2 मिनट तक लग सकते हैं।",
    reviewed: true,
  },
  "consultation.record.status.left": {
    text: "{left} बाकी। रिकॉर्डिंग खत्म होने पर आपका ट्रांसक्रिप्ट दिखेगा।",
    reviewed: true,
  },
  "consultation.record.status.limitOf": {
    text: "{limit} में",
    reviewed: true,
  },
  "consultation.record.status.paused": {
    text: "रिकॉर्डिंग रुकी हुई है",
    reviewed: true,
  },
  "consultation.record.status.preparing": {
    text: "आपका ट्रांसक्रिप्ट तैयार हो रहा है",
    reviewed: true,
  },
  "consultation.record.status.recording": {
    text: "रिकॉर्ड हो रहा है",
    reviewed: true,
  },
  "consultation.record.status.takeUp": {
    text: "इसमें 2 मिनट तक लग सकते हैं।",
    reviewed: true,
  },
  "consultation.record.status.waiting": {
    text: "माइक्रोफ़ोन की अनुमति का इंतज़ार है",
    reviewed: true,
  },
  "consultation.record.stop": {
    text: "रोकें और ट्रांसक्रिप्ट बनाएँ",
    reviewed: true,
  },
  "consultation.record.sttOff": {
    text: "बोलने की पहचान अभी उपलब्ध नहीं है, इसलिए रिकॉर्डिंग बंद है। ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.sttOffWith": {
    text: "बोलने की पहचान अभी उपलब्ध नहीं है, इसलिए रिकॉर्डिंग बंद है। {status} ट्रांसक्रिप्ट हाथ से जोड़ने के लिए टाइप करें या डेमो इस्तेमाल करें चुनें।",
    reviewed: true,
  },
  "consultation.record.title": { text: "परामर्श रिकॉर्ड करें", reviewed: true },
  "consultation.record.tryAgain": { text: "फिर कोशिश करें", reviewed: true },
  "consultation.retention.discarded": {
    text: "नहीं रखा गया: पेज रीलोड करने या छोड़ने पर हट जाएगा",
    reviewed: true,
  },
  "consultation.retention.kept": {
    text: "इस डिवाइस पर रखा गया है, एन्क्रिप्टेड नहीं है",
    reviewed: true,
  },
  "consultation.review.count": {
    one: "{count} आइटम देखें",
    other: "{count} आइटम देखें",
    reviewed: true,
  },
  "consultation.review.followUpNext": {
    text: "अगला फ़ॉलो-अप देखें",
    reviewed: true,
  },
  "consultation.review.medicine": { text: "दवा देखें", reviewed: true },
  "consultation.review.needed": {
    text: "आपकी समीक्षा ज़रूरी है",
    reviewed: true,
  },
  "consultation.review.overview": { text: "सारांश", reviewed: true },
  "consultation.review.play": { text: "प्रश्न चलाएँ", reviewed: true },
  "consultation.review.questionsTitle": { text: "आपके प्रश्न", reviewed: true },
  "consultation.review.readAloud": {
    text: "मेरा प्रश्न ज़ोर से पढ़ें",
    reviewed: true,
  },
  "consultation.review.stopReading": { text: "पढ़ना रोकें", reviewed: true },
  "consultation.review.tabsAria": { text: "समीक्षा अनुभाग", reviewed: true },
  "consultation.review.title": { text: "मुलाकात की समीक्षा", reviewed: true },
  "consultation.review.updateFailed": {
    text: "वह प्रश्न अपडेट नहीं हो सका। ट्रांसक्रिप्ट फिर से खोलकर कोशिश करें।",
    reviewed: true,
  },
  "consultation.revision": { text: "संशोधन {n}", reviewed: true },
  "consultation.revision.history": { text: "संशोधन इतिहास", reviewed: true },
  "consultation.revision.meta": {
    text: "संशोधन {latest} में से {shown} · सहेजा गया {time}",
    reviewed: true,
  },
  "consultation.revision.metaOriginal": {
    text: "संशोधन {latest} में से {shown} · मूल स्रोत · सहेजा गया {time}",
    reviewed: true,
  },
  "consultation.revision.original": {
    text: "संशोधन {n} · मूल",
    reviewed: true,
  },
  "consultation.saved.delete": { text: "यह परामर्श हटाएँ", reviewed: true },
  "consultation.saved.empty": {
    text: "{name} के लिए अभी कोई सहेजा गया ट्रांसक्रिप्ट नहीं है। एक जोड़ते समय “इस डिवाइस पर रखें” चालू करें।",
    reviewed: true,
  },
  "consultation.saved.meta": {
    text: "{retention} · अपडेट किया गया {time}",
    reviewed: true,
  },
  "consultation.saved.title": { text: "सहेजे गए ट्रांसक्रिप्ट", reviewed: true },
  "consultation.source.cloud": {
    text: "रिकॉर्डिंग, Sarvam (क्लाउड) द्वारा ट्रांसक्रिप्ट की गई",
    reviewed: true,
  },
  "consultation.source.fixture": {
    text: "उदाहरण परामर्श",
    reviewed: true,
  },
  "consultation.source.local": {
    text: "रिकॉर्डिंग, Sva द्वारा ट्रांसक्रिप्ट की गई",
    reviewed: true,
  },
  "consultation.source.manual": { text: "हाथ से दर्ज", reviewed: true },
  "consultation.speaker.doctor": { text: "डॉक्टर", reviewed: true },
  "consultation.speaker.labeled": {
    text: "{who} (आपके द्वारा चिह्नित)",
    reviewed: true,
  },
  "consultation.speaker.patient": { text: "मरीज़", reviewed: true },
  "consultation.speaker.unknown": { text: "अज्ञात वक्ता", reviewed: true },
  "consultation.storageUnavailable": {
    text: "इस ब्राउज़र में लोकल स्टोरेज नहीं खुल सका। सामान्य (निजी नहीं) विंडो आज़माएँ।",
    reviewed: true,
  },
  "consultation.summary.added": {
    text: "चेकलिस्ट में जोड़ा गया",
    reviewed: true,
  },
  "consultation.summary.confirm": { text: "पुष्टि करें और जोड़ें", reviewed: true },
  "consultation.summary.confirmAria": {
    text: "डॉक्टर का निर्देश पुष्टि करें और जोड़ें: {text}",
    reviewed: true,
  },
  "consultation.summary.confirmSpeaker": {
    text: "सहेजने से पहले पुष्टि करें कि यह किसने कहा",
    reviewed: true,
  },
  "consultation.summary.finding": {
    text: "मुख्य उद्धरण खोजे जा रहे हैं…",
    reviewed: true,
  },
  "consultation.summary.none": {
    text: "कोई स्पष्ट मुख्य बातें नहीं मिलीं।",
    reviewed: true,
  },
  "consultation.summary.openTranscript": {
    text: "ट्रांसक्रिप्ट खोलें",
    reviewed: true,
  },
  "consultation.summary.taskFailed": {
    text: "काम नहीं जोड़ा जा सका। मुलाकातों में अपनी चेकलिस्ट देखें।",
    reviewed: true,
  },
  "consultation.summary.taskSaved": {
    text: "काम “अगली मुलाकात से पहले” में जोड़ा गया।",
    reviewed: true,
  },
  "consultation.summary.tasksHint": {
    text: "पुष्टि करें कि डॉक्टर ने ये ठीक-ठीक शब्द आपकी चेकलिस्ट में जोड़ने का निर्देश दिया था।",
    reviewed: true,
  },
  "consultation.summary.tasksTitle": {
    text: "अगली मुलाकात के लिए सुझाए गए काम",
    reviewed: true,
  },
  "consultation.summary.title": { text: "मुलाकात का सारांश", reviewed: true },
  "consultation.summary.unavailable": {
    text: "सारांश उपलब्ध नहीं है। आप फिर भी ट्रांसक्रिप्ट खोल सकते हैं।",
    reviewed: true,
  },
  "consultation.task.added": {
    text: "काम “अगली मुलाकात से पहले” में जोड़ा गया।",
    reviewed: true,
  },
  "consultation.task.addSelected": {
    text: "चुने गए शब्द मुलाकात की चेकलिस्ट में जोड़ें",
    reviewed: true,
  },
  "consultation.task.failed": {
    text: "काम नहीं जोड़ा जा सका। मुलाकातों की सूची देखें।",
    reviewed: true,
  },
  "consultation.task.select": {
    text: "“डॉक्टर” चिह्नित एक अनुच्छेद से अधिकतम 300 अक्षर चुनें।",
    reviewed: true,
  },
  "consultation.transcript.backLatest": {
    text: "नवीनतम संशोधन पर वापस जाएँ",
    reviewed: true,
  },
  "consultation.transcript.loading": {
    text: "ट्रांसक्रिप्ट लोड हो रहा है।",
    reviewed: true,
  },
  "consultation.transcript.title": { text: "ट्रांसक्रिप्ट", reviewed: true },
  "consultation.visit.open": { text: "पूरी मुलाकात रिकॉर्ड करें", reviewed: false },
  "consultation.visit.title": { text: "पूरी मुलाकात रिकॉर्ड करें", reviewed: false },
  "consultation.visit.onDevice": { text: "ऑडियो इसी डिवाइस पर रहता है", reviewed: false },
  "consultation.visit.onDeviceShort": { text: "इसी डिवाइस पर", reviewed: false },
  "consultation.visit.spaceLeft": { text: "लगभग {n} मिनट की जगह बाकी है", reviewed: false },
  "consultation.visit.languagePrompt": { text: "इस मुलाकात में बोली जाने वाली भाषा चुनें", reviewed: false },
  "consultation.visit.consentPrompt": { text: "शुरू करने से पहले कमरे में सभी से पूछें", reviewed: false },
  "consultation.visit.agree": { text: "कमरे में सभी रिकॉर्ड होने पर सहमत हैं", reviewed: false },
  "consultation.visit.joined": { text: "कोई और आया", reviewed: false },
  "consultation.visit.joinedPrompt": { text: "रिकॉर्डिंग रुकी है। नए व्यक्ति से भी पूछें।", reviewed: false },
  "consultation.visit.stop": { text: "रोकें", reviewed: false },
  "consultation.visit.discard": { text: "हटाएँ", reviewed: false },
  "consultation.visit.discardConfirm": { text: "{time} की {length} लंबी रिकॉर्डिंग हटाएँ? उसका ऑडियो इस डिवाइस से मिटा दिया जाएगा।", reviewed: false },
  "consultation.visit.discardYes": { text: "रिकॉर्डिंग हटाएँ", reviewed: false },
  "consultation.visit.closeHint": { text: "बंद करने के लिए रोकें या हटाएँ दबाएँ।", reviewed: false },
  "consultation.visit.lowStorage": { text: "रुका हुआ: इस डिवाइस में जगह कम है। जगह खाली करके फिर शुरू करें, या रोकें दबाएँ।", reviewed: false },
  "consultation.visit.saveError": { text: "रुका हुआ: ऑडियो सेव नहीं हो सका। सेव हुआ हिस्सा रखने के लिए रोकें दबाएँ।", reviewed: false },
  "consultation.visit.saved": { text: "इस डिवाइस पर सेव हुआ: {length}", reviewed: false },
  "consultation.visit.done": { text: "हो गया", reviewed: false },
  "consultation.visit.failure.denied": { text: "माइक्रोफ़ोन की अनुमति रोकी गई है। ब्राउज़र सेटिंग में इस साइट को माइक्रोफ़ोन की अनुमति दें, फिर दोबारा कोशिश करें।", reviewed: false },
  "consultation.visit.failure.noMic": { text: "कोई चालू माइक्रोफ़ोन नहीं मिला। माइक्रोफ़ोन जोड़कर दोबारा कोशिश करें।", reviewed: false },
  "consultation.visit.failure.unsupported": { text: "यह ब्राउज़र यहाँ ऑडियो रिकॉर्ड नहीं कर सकता। सुरक्षित कनेक्शन पर नया ब्राउज़र इस्तेमाल करें।", reviewed: false },
  "consultation.visit.failure.noSpace": { text: "इस डिवाइस में पर्याप्त जगह नहीं है। जगह खाली करके दोबारा कोशिश करें।", reviewed: false },
  "consultation.visit.failure.storage": { text: "ऑडियो सेव नहीं हो सका। पहले से सेव हुआ हिस्सा आपकी मुलाकात रिकॉर्डिंग में है।", reviewed: false },
  "consultation.visit.failure.interrupted": { text: "रिकॉर्डिंग बीच में रुक गई। पहले से सेव हुआ हिस्सा आपकी मुलाकात रिकॉर्डिंग में है।", reviewed: false },
  "consultation.visit.listTitle": { text: "मुलाकात रिकॉर्डिंग", reviewed: false },
  "consultation.visit.recover.title": { text: "अधूरी मुलाकात · {time}", reviewed: false },
  "consultation.visit.recover.length": { text: "रिकॉर्ड हुआ: {length}", reviewed: false },
  "consultation.visit.recover.continue": { text: "रिकॉर्डिंग जारी रखें", reviewed: false },
  "consultation.visit.recover.finish": { text: "अभी तक की रिकॉर्डिंग रखें और समाप्त करें", reviewed: false },
  "consultation.visit.recover.paused": { text: "रिकॉर्डिंग रोकी गई थी।", reviewed: false },
  "consultation.visit.recover.background": { text: "ऐप बैकग्राउंड में चला गया।", reviewed: false },
  "consultation.visit.recover.interrupted": { text: "आवाज़ में रुकावट आई।", reviewed: false },
  "consultation.visit.recover.storage": { text: "स्टोरेज कम था।", reviewed: false },
  "consultation.visit.recover.joined": { text: "मुलाकात में कोई और शामिल हुआ।", reviewed: false },
  "consultation.visit.recover.crashed": { text: "रिकॉर्डिंग अचानक बंद हो गई।", reviewed: false },
  "consultation.visit.recover.mic": { text: "माइक्रोफ़ोन डिस्कनेक्ट हुआ।", reviewed: false },
  "consultation.visit.recover.error": { text: "रिकॉर्डिंग अपडेट नहीं हो सकी। फिर कोशिश करें।", reviewed: false },
  "consultation.visit.gaps": { one: "{count} अंतराल", other: "{count} अंतराल", reviewed: false },
  "consultation.visit.audioDeleted": { text: "ऑडियो मिटाया गया", reviewed: false },
  "consultation.visit.play": { text: "चलाएँ", reviewed: false },
  "consultation.visit.close": { text: "बंद करें", reviewed: false },
  "consultation.visit.part": { text: "भाग {n}/{total}", reviewed: false },
  "consultation.visit.deleteAudio": { text: "ऑडियो मिटाएँ", reviewed: false },
  "consultation.visit.deleteRecording": { text: "रिकॉर्डिंग मिटाएँ", reviewed: false },
  "consultation.visit.confirmAudio": { text: "{time} की रिकॉर्डिंग का ऑडियो मिटाएँ? तारीख, लंबाई और अंतराल बने रहेंगे।", reviewed: false },
  "consultation.visit.confirmRecording": { text: "{time} की रिकॉर्डिंग मिटाएँ? इसे वापस नहीं लाया जा सकता।", reviewed: false },
  "consultation.visit.playError": { text: "यह रिकॉर्डिंग नहीं चल सकी।", reviewed: false },
  "consultation.visit.actionError": { text: "उसे मिटाया नहीं जा सका। दोबारा कोशिश करें।", reviewed: false },
  "consultation.remote.title": { text: "किसी बाहरी सेवा से तुलना करें", reviewed: false },
  "consultation.remote.body": { text: "आपने सेटिंग्स में बाहरी एक्सट्रैक्शन चालू किया है। इस विज़िट के लिए, डिवाइस से कुछ भी जाने से पहले देखें कि ठीक-ठीक क्या भेजा जाएगा।", reviewed: false },
  "consultation.remote.open": { text: "देखें कि क्या भेजा जाएगा", reviewed: false },
  "consultation.remote.previewTitle": { text: "सुझावों के लिए यह विज़िट भेजें?", reviewed: false },
  "consultation.remote.where": { text: "कहाँ", reviewed: false },
  "consultation.remote.outside": { text: "बाहरी सेवा प्रदाता", reviewed: false },
  "consultation.remote.recipient": { text: "प्राप्तकर्ता", reviewed: false },
  "consultation.remote.sent": { text: "भेजा जाएगा", reviewed: false },
  "consultation.remote.sentText": { text: "केवल नीचे दिया गया पाठ, ट्रांसक्रिप्ट संस्करण {n} से। कोई ऑडियो, नाम या अन्य रिकॉर्ड नहीं।", reviewed: false },
  "consultation.remote.textLabel": { text: "भेजा जाने वाला पाठ", reviewed: false },
  "consultation.remote.notNow": { text: "अभी नहीं", reviewed: false },
  "consultation.remote.send": { text: "भेजें", reviewed: false },
  "consultation.remote.sending": { text: "बाहरी सेवा का इंतज़ार है। यहाँ आपकी समीक्षा में कोई बदलाव नहीं हुआ।", reviewed: false },
  "consultation.remote.failed": { text: "बाहरी सेवा ने जवाब नहीं दिया। कुछ नहीं बदला गया, और इस डिवाइस के सुझाव अब भी काम करते हैं।", reviewed: false },
  "consultation.remote.unavailable": { text: "आपकी चुनी हुई सेवा अभी उपलब्ध नहीं है। कुछ नहीं भेजा गया।", reviewed: false },
  "consultation.remote.compareNote": { text: "इनकी तुलना विज़िट के अपने शब्दों से करें। कोई भी सत्यापित या सहेजा नहीं गया है; उपयोग से पहले समीक्षा में हर फ़ील्ड जाँचें।", reviewed: false },
  "consultation.remote.local": { text: "इस डिवाइस पर", reviewed: false },
  "consultation.remote.from": { text: "{provider} से", reviewed: false },
  "consultation.remote.none": { text: "कोई सुझाव नहीं।", reviewed: false },
  "consultation.remote.unverified": { text: "सत्यापित नहीं", reviewed: false },
  "consultation.remote.kind.medication": { text: "दवा", reviewed: false },
  "consultation.remote.kind.followUp": { text: "फ़ॉलो-अप", reviewed: false },
  "consultation.remote.kind.measurement": { text: "माप", reviewed: false },
  "consultation.remote.kind.note": { text: "नोट", reviewed: false },
  "consultation.remote.dropped": { one: "{count} बाहरी सुझाव विज़िट के शब्दों से मेल नहीं खाया और नहीं दिखाया गया।", other: "{count} बाहरी सुझाव विज़िट के शब्दों से मेल नहीं खाए और नहीं दिखाए गए।", reviewed: false },
};
