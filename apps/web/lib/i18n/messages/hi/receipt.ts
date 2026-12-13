import type { FeatureCatalog } from "../../types";
import type { K } from "../en/receipt";

export const hi: FeatureCatalog<K>["hi"] = {
  "receipt.visitReview.sessionOnly": { text: "पेज छोड़ने या फिर से लोड करने पर बाद के लिए रखी बातें हट जाएँगी।", reviewed: false },
  "receipt.visitReview.finish": { text: "समाप्त करें", reviewed: false },
  "receipt.visitReview.title": { text: "यह मुलाकात जाँचें", reviewed: false },
  "receipt.visitReview.recap": { one: "1 बात मिली। ध्यान से जाँचें: {uncertain}।", other: "{count} बातें मिलीं। {uncertain} को और ध्यान से जाँचें।", reviewed: false },
  "receipt.visitReview.start": { text: "शुरू करें", reviewed: false },
  "receipt.visitReview.later": { text: "पक्का नहीं, बाद में तय करें", reviewed: false },
  "receipt.visitReview.reject": { text: "यह निर्देश नहीं है", reviewed: false },
  "receipt.visitReview.rejectConfirm": { text: "हटाने की पुष्टि करें", reviewed: false },
  "receipt.visitReview.cancel": { text: "रद्द करें", reviewed: false },
  "receipt.visitReview.commands": { text: "आवाज़ से निर्देश", reviewed: false },
  "receipt.visitReview.examples": { text: "बाद में देखने के लिए “Later” या “Next” और बाहर जाने के लिए “Stop” कहें। पुष्टि सिर्फ़ छूकर कर सकते हैं।", reviewed: false },
  "receipt.visitReview.end": { text: "{done} पुष्टि हुई · {deferred} बाद में · {rejected} हटाए", reviewed: false },
  "receipt.visitReview.resume": { text: "बाद के लिए रखी बातें फिर देखें", reviewed: false },
  "receipt.title": { text: "समीक्षा", reviewed: true },
  "receipt.common.selectInParagraph": {
    text: "ऊपर दिए गए ट्रांसक्रिप्ट के एक पैराग्राफ़ के अंदर के शब्द चुनें, फिर बटन दोबारा दबाएँ।",
    reviewed: true,
  },
  "receipt.common.suggestUnavailable": {
    text: "अभी सुझाव उपलब्ध नहीं हैं।",
    reviewed: true,
  },
  "receipt.common.selectYourself": {
    text: "{error} ट्रांसक्रिप्ट के शब्द खुद चुनें।",
    reviewed: true,
  },
  "receipt.common.useWords": { text: "चुने गए शब्द इस्तेमाल करें", reviewed: true },
  "receipt.common.remove": { text: "हटाएँ", reviewed: true },
  "receipt.common.useWordsFor": {
    text: "{label} के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: true,
  },
  "receipt.common.removeWordsFor": {
    text: "{label} के लिए शब्द हटाएँ",
    reviewed: true,
  },
  "receipt.common.notSpecified": { text: "बताया नहीं गया", reviewed: true },
  "receipt.common.notSaid": { text: "कहा नहीं गया", reviewed: true },
  "receipt.common.revision": {
    text: "संशोधन {rev} · {speaker}",
    reviewed: true,
  },
  "receipt.common.checkEachField": {
    text: "हर जानकारी जाँचें",
    reviewed: true,
  },
  "receipt.common.confirmSpeaker": {
    text: "सेव करने से पहले पक्का करें कि यह किसने कहा",
    reviewed: true,
  },
  "receipt.common.couldntSave": {
    text: "सेव नहीं हो सका। कुछ नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.common.alreadySaved": {
    text: "यह पहले से देखभाल योजना में है। दोबारा नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.common.openTranscript": { text: "ट्रांसक्रिप्ट खोलें", reviewed: true },
  "receipt.common.reading": {
    text: "ट्रांसक्रिप्ट पढ़ा जा रहा है",
    reviewed: true,
  },
  "receipt.common.suggest": { text: "ट्रांसक्रिप्ट से सुझाएँ", reviewed: true },
  "receipt.common.careReceipt": { text: "देखभाल रसीद", reviewed: true },
  "receipt.common.labelValue": { text: "{label}: {value}", reviewed: true },
  "receipt.common.chooseHowConfirm": {
    text: "इसे कैसे पक्का किया, यह चुनें और हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.common.dropped": {
    one: "ट्रांसक्रिप्ट के इस संस्करण से उद्धृत शब्द मेल नहीं खाते, इसलिए 1 सुझाव छोड़ा गया।",
    other:
      "ट्रांसक्रिप्ट के इस संस्करण से उद्धृत शब्द मेल नहीं खाते, इसलिए {count} सुझाव छोड़े गए।",
    reviewed: true,
  },
  "receipt.common.unused": {
    one: "पैराग्राफ़ {list} के कुछ शब्द सुझावों के लिए इस्तेमाल नहीं हुए (समर्थित निर्देश नहीं है, या ऐप को कहा गया पाठ है)। इसे खुद पढ़ें।",
    other:
      "पैराग्राफ़ {list} के कुछ शब्द सुझावों के लिए इस्तेमाल नहीं हुए (समर्थित निर्देश नहीं है, या ऐप को कहा गया पाठ है)। इन्हें खुद पढ़ें।",
    reviewed: true,
  },
  "receipt.method.legendVerify": { text: "इसे कैसे जाँचा?", reviewed: true },
  "receipt.method.legendConfirm": {
    text: "इसे कैसे पक्का किया?",
    reviewed: true,
  },
  "receipt.method.prescriptionShort": {
    text: "लिखे हुए नुस्खे से मिलान किया",
    reviewed: true,
  },
  "receipt.method.prescriptionLong": {
    text: "मैंने लिखे हुए नोट या नुस्खे से मिलान किया",
    reviewed: true,
  },
  "receipt.method.clinician": {
    text: "डॉक्टर ने मेरे साथ इसकी पुष्टि की",
    reviewed: true,
  },
  "receipt.state.savedInVisits": {
    text: "विज़िट में सहेजा गया",
    reviewed: true,
  },
  "receipt.state.readyToSave": {
    text: "तैयार · सहेजा जा सकता है",
    reviewed: true,
  },
  "receipt.state.needsConfirmation": { text: "पुष्टि ज़रूरी है", reviewed: true },
  "receipt.state.needsVerification": { text: "जाँच ज़रूरी है", reviewed: true },
  "receipt.field.name": { text: "दवा का नाम", reviewed: true },
  "receipt.field.strength": { text: "ताकत", reviewed: true },
  "receipt.field.dose": { text: "खुराक", reviewed: true },
  "receipt.field.frequency": { text: "कितनी बार", reviewed: true },
  "receipt.field.frequencyShort": { text: "आवृत्ति", reviewed: true },
  "receipt.field.weekday": { text: "हफ़्ते का दिन", reviewed: true },
  "receipt.field.mealTiming": { text: "खाने के साथ का समय", reviewed: true },
  "receipt.field.explicitTimes": { text: "घड़ी का समय", reviewed: true },
  "receipt.field.startDate": { text: "शुरू होने की तारीख", reviewed: true },
  "receipt.field.fuDate": { text: "तारीख", reviewed: true },
  "receipt.field.fuTime": { text: "समय", reviewed: true },
  "receipt.field.fuFacility": { text: "जगह", reviewed: true },
  "receipt.field.msMetric": { text: "क्या मापना है", reviewed: true },
  "receipt.field.msTiming": { text: "कब", reviewed: true },
  "receipt.missing.name": { text: "दवा का नाम", reviewed: true },
  "receipt.missing.dose": { text: "खुराक", reviewed: true },
  "receipt.missing.frequency": { text: "कितनी बार", reviewed: true },
  "receipt.missing.weekday": { text: "हफ़्ते का दिन", reviewed: true },
  "receipt.missing.timing": { text: "समय", reviewed: true },
  "receipt.block.selectWords": {
    text: "{field}: ट्रांसक्रिप्ट में वे शब्द चुनें जो यह कहते हैं।",
    reviewed: true,
  },
  "receipt.block.doctorVerify": {
    text: "आपने जो पैराग्राफ़ चुने हैं, उन्हें ट्रांसक्रिप्ट में डॉक्टर के रूप में चिह्नित करें। केवल डॉक्टर के निर्देशों की जाँच हो सकती है।",
    reviewed: true,
  },
  "receipt.block.doctorConfirm": {
    text: "आपने जो पैराग्राफ़ चुने हैं, उन्हें ट्रांसक्रिप्ट में डॉक्टर के रूप में चिह्नित करें। केवल डॉक्टर के निर्देशों की पुष्टि हो सकती है।",
    reviewed: true,
  },
  "receipt.block.keepLimit": {
    text: "हर मान 200 अक्षरों से कम रखें।",
    reviewed: true,
  },
  "receipt.explain.attested": {
    text: "'बताया नहीं गया' चिह्नित जानकारी समेत हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.medMissing": {
    text: "दवा का नाम, खुराक और कितनी बार, ये ज़रूरी हैं। हफ़्ते में एक बार वाली दवा के लिए दिन भी चाहिए।",
    reviewed: true,
  },
  "receipt.explain.twiceSlots": {
    text: "दिन में दो बार के लिए नुस्खे के दो समय चाहिए।",
    reviewed: true,
  },
  "receipt.explain.timesMatch": {
    text: "समय की संख्या बार से मेल खानी चाहिए (रोज़ या हफ़्ते में 1, दिन में दो बार 2)।",
    reviewed: true,
  },
  "receipt.explain.timingRequired": {
    text: "खाने के साथ का समय या नुस्खे का समय जोड़ें।",
    reviewed: true,
  },
  "receipt.explain.ambiguous": {
    text: "एक जानकारी अस्पष्ट है। पक्का करने से पहले उसे सुधारें।",
    reviewed: true,
  },
  "receipt.explain.unsupported": {
    text: "यह समय-सारणी समर्थित नहीं है। इसे लंबित रखें और डॉक्टर से पूछें।",
    reviewed: true,
  },
  "receipt.explain.doctorOnly": {
    text: "केवल डॉक्टर के रूप में चिह्नित पाठ ही किसी निर्देश की पुष्टि कर सकता है।",
    reviewed: true,
  },
  "receipt.explain.staleText": {
    text: "चुना गया पाठ अब ट्रांसक्रिप्ट से मेल नहीं खाता। उसे फिर से चुनें।",
    reviewed: true,
  },
  "receipt.explain.revisionChanged": {
    text: "चुनने के बाद ट्रांसक्रिप्ट बदल गया। शब्द फिर से चुनें।",
    reviewed: true,
  },
  "receipt.explain.versionStale": {
    text: "यह संस्करण पुराना है। कुछ नहीं बदला गया।",
    reviewed: true,
  },
  "receipt.explain.profileChanged": {
    text: "सक्रिय प्रोफ़ाइल बदल गई। कुछ सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.explain.medFallback": {
    text: "यह दवा अभी पक्की नहीं हो सकती। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.fuMissing": {
    text: "फ़ॉलो-अप की तारीख ज़रूरी है।",
    reviewed: true,
  },
  "receipt.explain.fuRelative": {
    text: "तारीख, परामर्श की तारीख और बताए गए अंतराल के जोड़ से मेल नहीं खाती। दोनों जाँचें।",
    reviewed: true,
  },
  "receipt.explain.fuFallback": {
    text: "यह फ़ॉलो-अप अभी पक्का नहीं हो सकता। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.msMissing": {
    text: "क्या मापना है और कितनी बार, ये ज़रूरी हैं।",
    reviewed: true,
  },
  "receipt.explain.msWeekly": {
    text: "हफ़्ते में एक बार वाले मापन कार्य अभी समर्थित नहीं हैं, क्योंकि हफ़्ते का दिन दर्ज नहीं हो सकता। इसे लंबित रखें और डॉक्टर से पूछें।",
    reviewed: true,
  },
  "receipt.explain.msFallback": {
    text: "यह मापन कार्य अभी पक्का नहीं हो सकता। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.notePatient": {
    text: "इसे मरीज़ के अपने कथन के रूप में रखने के लिए ट्रांसक्रिप्ट में इस पैराग्राफ़ को मरीज़ के रूप में चिह्नित करें।",
    reviewed: true,
  },
  "receipt.explain.noteOther": {
    text: "यह नोट किसी दूसरी प्रोफ़ाइल का है। कुछ सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.explain.noteFallback": {
    text: "यह नोट नहीं रखा जा सका। कुछ सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.med.heading": { text: "जाँचने वाली दवा", reviewed: true },
  "receipt.med.section": { text: "दवा", reviewed: true },
  "receipt.med.possible": { text: "{count} संभावित दवाएँ", reviewed: true },
  "receipt.med.inCarePlan": { text: "देखभाल योजना में", reviewed: true },
  "receipt.med.checking": {
    text: "ट्रांसक्रिप्ट जाँचा जा रहा है…",
    reviewed: true,
  },
  "receipt.med.stillNeeded": { text: "अभी ज़रूरी: {list}", reviewed: true },
  "receipt.med.stillNeededFooter": {
    text: "अभी ज़रूरी: {list}।",
    reviewed: true,
  },
  "receipt.med.chooseOne": { text: "जाँचने के लिए एक चुनें", reviewed: true },
  "receipt.med.reviewOrAdd": {
    text: "ट्रांसक्रिप्ट से विवरण देखें या जोड़ें",
    reviewed: true,
  },
  "receipt.med.addMedicine": { text: "दवा जोड़ें", reviewed: true },
  "receipt.med.reviewMedicine": { text: "दवा देखें", reviewed: true },
  "receipt.med.reviewNext": { text: "सुझाई गई अगली दवा देखें", reviewed: true },
  "receipt.med.noMedication": {
    text: "कोई दवा नहीं मिली। आप विवरण लिख सकते हैं और ट्रांसक्रिप्ट के शब्द जोड़ सकते हैं।",
    reviewed: true,
  },
  "receipt.med.chooseToReview": {
    text: "जाँचने के लिए एक दवा चुनें।",
    reviewed: true,
  },
  "receipt.suggest.placeDevice": { text: "इस डिवाइस पर सुझाया गया", reviewed: false },
  "receipt.suggest.placeServer": { text: "Sva सर्वर ने सुझाया", reviewed: false },
  "receipt.med.suggestedCheck": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.med.unnamed": { text: "बिना नाम की दवा {n}", reviewed: true },
  "receipt.med.unclear": {
    text: "{field} ट्रांसक्रिप्ट में अस्पष्ट है ({quote})। उसे खाली छोड़ा गया। नुस्खा जाँचें।",
    reviewed: true,
  },
  "receipt.med.editDetails": { text: "दवा का विवरण बदलें", reviewed: true },
  "receipt.med.enterMissing": {
    text: "छूटे हुए विवरण भरें और ट्रांसक्रिप्ट के सटीक शब्द जोड़ें।",
    reviewed: true,
  },
  "receipt.med.nameLabel": {
    text: "दवा का नाम, जैसा कहा गया",
    reviewed: true,
  },
  "receipt.med.namePlaceholder": { text: "Metformin", reviewed: true },
  "receipt.med.strengthAmount": { text: "ताकत की मात्रा", reviewed: true },
  "receipt.med.strengthUnit": { text: "ताकत की यूनिट", reviewed: true },
  "receipt.med.unitMg": { text: "mg", reviewed: true },
  "receipt.med.unitTablet": { text: "tablet", reviewed: true },
  "receipt.med.doseEach": { text: "हर बार की खुराक", reviewed: true },
  "receipt.med.doseAmount": { text: "खुराक की मात्रा", reviewed: true },
  "receipt.med.doseUnit": { text: "खुराक की यूनिट", reviewed: true },
  "receipt.med.withMeals": { text: "खाने के साथ", reviewed: true },
  "receipt.med.mealTimingAria": {
    text: "पहले, बाद में या साथ",
    reviewed: true,
  },
  "receipt.med.mealAria": { text: "भोजन", reviewed: true },
  "receipt.med.clockTimes": {
    text: "घड़ी का समय, अगर दिया गया हो",
    reviewed: true,
  },
  "receipt.med.startDate": {
    text: "शुरू होने की तारीख, अगर दी गई हो",
    reviewed: true,
  },
  "receipt.med.notStated": { text: "बताया नहीं गया", reviewed: true },
  "receipt.med.inPlan": { text: "{name} की देखभाल योजना में", reviewed: true },
  "receipt.med.inThisProfile": {
    text: "इस प्रोफ़ाइल की देखभाल योजना में",
    reviewed: true,
  },
  "receipt.med.appearsNow": {
    text: "यह अब आज और दवाइयों में दिखेगा।",
    reviewed: true,
  },
  "receipt.med.versionLine": {
    text: "देखभाल योजना में · संस्करण {version}",
    reviewed: true,
  },
  "receipt.med.tickNote": {
    text: "नुस्खे से मिलान करने या डॉक्टर की पुष्टि के बाद ही हर मान पर निशान लगाएँ।",
    reviewed: true,
  },
  "receipt.med.correctionWarn": {
    text: "यह लागू दवा में सुधार है। सहेजने पर संस्करण {next} बनेगा और संस्करण {applied} हटेगा। हर जानकारी फिर से जाँचें।",
    reviewed: true,
  },
  "receipt.med.saveCorrection": {
    text: "सुधार को संस्करण {version} के रूप में सहेजें",
    reviewed: true,
  },
  "receipt.med.addToPlan": {
    text: "{name} की देखभाल योजना में जोड़ें",
    reviewed: true,
  },
  "receipt.med.addToThisPlan": {
    text: "इस प्रोफ़ाइल की देखभाल योजना में जोड़ें",
    reviewed: true,
  },
  "receipt.med.correctThis": { text: "यह दवा सुधारें", reviewed: true },
  "receipt.med.confirmFirst": {
    text: "हर जानकारी पक्की करें, और यह दवा जोड़ने से पहले चुनें कि इसे कैसे जाँचा गया।",
    reviewed: true,
  },
  "receipt.med.added": {
    text: "{name} की देखभाल योजना में 1 दवा जोड़ी गई।",
    reviewed: true,
  },
  "receipt.med.version": {
    text: "संस्करण {version} अब सक्रिय है। संस्करण {prev} इतिहास में रखा गया है।",
    reviewed: true,
  },
  "receipt.med.problemFallback": {
    text: "मान जाँचें: संख्याएँ धनात्मक होनी चाहिए, समय 08:00 जैसा हो।",
    reviewed: true,
  },
  "receipt.med.suggestedDetails": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.weekday.mon": { text: "सोम", reviewed: true },
  "receipt.weekday.tue": { text: "मंगल", reviewed: true },
  "receipt.weekday.wed": { text: "बुध", reviewed: true },
  "receipt.weekday.thu": { text: "गुरु", reviewed: true },
  "receipt.weekday.fri": { text: "शुक्र", reviewed: true },
  "receipt.weekday.sat": { text: "शनि", reviewed: true },
  "receipt.weekday.sun": { text: "रवि", reviewed: true },
  "receipt.timing.before": { text: "पहले", reviewed: true },
  "receipt.timing.after": { text: "बाद में", reviewed: true },
  "receipt.timing.with": { text: "साथ", reviewed: true },
  "receipt.meal.breakfast": { text: "नाश्ता", reviewed: true },
  "receipt.meal.lunch": { text: "दोपहर का खाना", reviewed: true },
  "receipt.meal.dinner": { text: "रात का खाना", reviewed: true },
  "receipt.meal.food": { text: "खाना", reviewed: true },
  "receipt.freq.daily": { text: "रोज़", reviewed: true },
  "receipt.freq.twice": { text: "दिन में दो बार", reviewed: true },
  "receipt.freq.weekly": { text: "हफ़्ते में एक बार", reviewed: true },
  "receipt.ms.heading": {
    text: "इस ट्रांसक्रिप्ट से मापन कार्य जोड़ें",
    reviewed: true,
  },
  "receipt.ms.hint": {
    text: "डॉक्टर के अपने शब्द इस्तेमाल करें। जो यूनिट या लक्ष्य डॉक्टर ने नहीं बताए, उन्हें छोड़ दें; Sva उन्हें कभी नहीं भरता।",
    reviewed: true,
  },
  "receipt.ms.timingLabel": {
    text: "कब (जैसा डॉक्टर ने कहा, अगर बताया गया हो)",
    reviewed: true,
  },
  "receipt.ms.timingPlaceholder": { text: "हर सुबह", reviewed: true },
  "receipt.ms.added": {
    text: "{name} की देखभाल योजना में मापन कार्य जोड़ा गया।",
    reviewed: true,
  },
  "receipt.ms.taskLine": { text: "मापन कार्य · {state}", reviewed: true },
  "receipt.ms.unitTarget": { text: "यूनिट और लक्ष्य", reviewed: true },
  "receipt.ms.notGiven": { text: "परामर्श में नहीं दिया गया", reviewed: true },
  "receipt.ms.addTask": { text: "मापन कार्य जोड़ें", reviewed: true },
  "receipt.ms.useWordsFor": {
    text: "मापन ({label}) के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: true,
  },
  "receipt.ms.removeWordsFor": {
    text: "मापन ({label}) के लिए शब्द हटाएँ",
    reviewed: true,
  },
  "receipt.fu.openTranscript": {
    text: "ट्रांसक्रिप्ट खोलें, एक पैराग्राफ़ के अंदर के शब्द चुनें, फिर बटन दोबारा दबाएँ।",
    reviewed: true,
  },
  "receipt.fu.saved": {
    text: "{name} के लिए फ़ॉलो-अप रिमाइंडर सहेजा गया: {date}। यह बुकिंग नहीं है।",
    reviewed: true,
  },
  "receipt.fu.alreadySaved": {
    text: "पहले से सहेजा गया है। दोबारा नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.fu.heading": { text: "फ़ॉलो-अप", reviewed: true },
  "receipt.fu.dateNeeds": { text: "तारीख स्पष्ट करनी होगी", reviewed: true },
  "receipt.fu.checkDate": {
    text: "रिमाइंडर सहेजने से पहले तारीख जाँचें",
    reviewed: true,
  },
  "receipt.fu.openVisits": { text: "विज़िट खोलें", reviewed: true },
  "receipt.fu.review": { text: "फ़ॉलो-अप देखें", reviewed: true },
  "receipt.fu.addFromTranscript": {
    text: "इस ट्रांसक्रिप्ट से फ़ॉलो-अप जोड़ें",
    reviewed: true,
  },
  "receipt.fu.hint": {
    text: "डॉक्टर ने कब वापस आने को कहा, वह दर्ज करें। हर जानकारी के लिए ट्रांसक्रिप्ट के सटीक शब्द चुनें। इससे रिमाइंडर सहेजा जाता है, बुकिंग नहीं।",
    reviewed: true,
  },
  "receipt.fu.suggestedFrom": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। अंतराल या हफ़्ते के दिन के रूप में बताई गई तारीखें {date} के परामर्श से गिनी गईं। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.fu.noneFound": {
    text: "कोई फ़ॉलो-अप नहीं मिला। ट्रांसक्रिप्ट के शब्द खुद चुनें।",
    reviewed: true,
  },
  "receipt.fu.unclear": {
    text: "{field} ट्रांसक्रिप्ट में अस्पष्ट है ({quote})। उसे खाली छोड़ा गया। लिखा हुआ नोट जाँचें या क्लिनिक से पूछें।",
    reviewed: true,
  },
  "receipt.fu.howDate": { text: "तारीख कैसे बताई गई?", reviewed: true },
  "receipt.fu.intervalExample": {
    text: "अंतराल के रूप में, जैसे “दो हफ़्ते में”",
    reviewed: true,
  },
  "receipt.fu.asDate": { text: "कैलेंडर तारीख के रूप में", reviewed: true },
  "receipt.fu.interval": { text: "अंतराल", reviewed: true },
  "receipt.fu.intervalAmount": { text: "अंतराल की मात्रा", reviewed: true },
  "receipt.fu.intervalUnit": { text: "अंतराल की यूनिट", reviewed: true },
  "receipt.unit.days": { text: "दिन", reviewed: true },
  "receipt.unit.weeks": { text: "हफ़्ते", reviewed: true },
  "receipt.fu.consultDate": { text: "परामर्श की तारीख", reviewed: true },
  "receipt.fu.intervalNote": {
    text: "अंतराल इसी तारीख से {tz} समय-क्षेत्र में कैलेंडर दिन गिनता है। अगर ट्रांसक्रिप्ट बाद में टाइप किया गया था तो इसे बदलें।",
    reviewed: true,
  },
  "receipt.fu.followUpDate": { text: "फ़ॉलो-अप की तारीख", reviewed: true },
  "receipt.fu.relative": {
    text: "{consultDate} से {amount} {unit} बाद {date} है।",
    reviewed: true,
  },
  "receipt.fu.timeOnly": {
    text: "समय (अगर डॉक्टर ने दिया हो तभी)",
    reviewed: true,
  },
  "receipt.fu.placeOnly": {
    text: "जगह (अगर बताई गई हो तभी)",
    reviewed: true,
  },
  "receipt.fu.dateOnlyNote": { text: "(सिर्फ़ तारीख)", reviewed: true },
  "receipt.fu.problemFallback": {
    text: "मान जाँचें: समय 10:30 जैसा हो।",
    reviewed: true,
  },
  "receipt.fu.reminderLine": {
    text: "फ़ॉलो-अप रिमाइंडर · {state}",
    reviewed: true,
  },
  "receipt.fu.saveReminder": { text: "फ़ॉलो-अप रिमाइंडर सहेजें", reviewed: true },
  "receipt.fu.useWordsFor": {
    text: "फ़ॉलो-अप ({label}) के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: true,
  },
  "receipt.fu.removeWordsFor": {
    text: "फ़ॉलो-अप ({label}) के लिए शब्द हटाएँ",
    reviewed: true,
  },
  "receipt.note.kept": {
    text: "नोट समीक्षा के लिए रखा गया। देखभाल योजना में कुछ नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.note.alreadyKept": {
    text: "यह नोट पहले से रखा गया है। दोबारा नहीं सहेजा गया।",
    reviewed: true,
  },
  "receipt.note.couldntKeep": {
    text: "सेव नहीं हो सका। कुछ नहीं रखा गया।",
    reviewed: true,
  },
  "receipt.note.heading": {
    text: "इस ट्रांसक्रिप्ट से एक नोट रखें",
    reviewed: true,
  },
  "receipt.note.hint": {
    text: "जीवनशैली की सलाह, मरीज़ ने जो कहा, या कोई अस्पष्ट निर्देश, इनके लिए। नोट में वही सटीक शब्द रहेंगे जो आप चुनेंगे। {safe}",
    reviewed: true,
  },
  "receipt.note.safe": {
    text: "नोट देखभाल योजना को कभी नहीं बदलते। वे दवा तय नहीं करते, रिमाइंडर नहीं लगाते और खुराक दर्ज नहीं करते।",
    reviewed: true,
  },
  "receipt.note.wordsLabel": { text: "ट्रांसक्रिप्ट के शब्द", reviewed: true },
  "receipt.note.kindQuestion": {
    text: "यह किस तरह का नोट है?",
    reviewed: true,
  },
  "receipt.note.label": { text: "नोट", reviewed: true },
  "receipt.note.kindNotChosen": {
    text: "प्रकार नहीं चुना गया",
    reviewed: true,
  },
  "receipt.note.keptNotAdded": {
    text: "समीक्षा के लिए रखा गया, देखभाल योजना में नहीं जोड़ा गया",
    reviewed: true,
  },
  "receipt.note.keepNote": { text: "नोट रखें", reviewed: true },
  "receipt.note.keptList": {
    text: "समीक्षा के लिए रखे गए नोट",
    reviewed: true,
  },
  "receipt.note.keptBadge": { text: "समीक्षा के लिए रखा गया", reviewed: true },
  "receipt.note.selectButton": {
    text: "ट्रांसक्रिप्ट के सटीक शब्द चुनें, फिर चुने गए शब्द इस्तेमाल करें दबाएँ।",
    reviewed: true,
  },
  "receipt.note.maxChars": {
    text: "एक नोट के लिए {max} अक्षर या उससे कम चुनें।",
    reviewed: true,
  },
  "receipt.note.chooseKind": {
    text: "यह किस तरह का नोट है, चुनें।",
    reviewed: true,
  },
  "receipt.note.useWordsAria": {
    text: "इस नोट के लिए चुने हुए शब्द उपयोग करें",
    reviewed: true,
  },
  "receipt.note.removeWordsAria": {
    text: "इस नोट के लिए शब्द हटाएँ",
    reviewed: true,
  },
  "receipt.noteKind.lifestyle": { text: "जीवनशैली की सलाह", reviewed: true },
  "receipt.noteKind.patient_statement": {
    text: "मरीज़ का अपना कथन",
    reviewed: true,
  },
  "receipt.noteKind.uncertain": {
    text: "अस्पष्ट या अनसुलझा निर्देश",
    reviewed: true,
  },
  "receipt.read.loading": {
    text: "Ayu की आवाज़ तैयार की जा रही है।",
    reviewed: true,
  },
  "receipt.read.playing": {
    text: "Ayu यह प्रस्ताव ज़ोर से पढ़ रही है।",
    reviewed: true,
  },
  "receipt.read.stop": { text: "रोकें", reviewed: true },
  "receipt.read.play": { text: "चलाएँ", reviewed: true },
  "receipt.read.again": { text: "फिर से ज़ोर से पढ़ें", reviewed: true },
  "receipt.read.readAloud": { text: "ज़ोर से पढ़ें", reviewed: true },
  "receipt.read.hintNamed": {
    text: "ज़ोर से पढ़ना जाँच नहीं है। नीचे हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.read.hintNoName": {
    text: "ज़ोर से पढ़ने के लिए दवा का नाम जोड़ें।",
    reviewed: true,
  },
  "receipt.read.changed": {
    text: "ज़ोर से पढ़ने के बाद बदलाव हुआ। फिर से पढ़ें।",
    reviewed: true,
  },
  "receipt.compare.action": { text: "पर्चे से मिलान करें", reviewed: false },
  "receipt.compare.title": { text: "मुलाक़ात और पर्चा", reviewed: false },
  "receipt.compare.pick": { text: "कौन सा पर्चा?", reviewed: false },
  "receipt.compare.docDated": { text: "{date} का पर्चा", reviewed: false },
  "receipt.compare.docUndated": { text: "बिना तारीख़ का पर्चा", reviewed: false },
  "receipt.compare.placeDevice": { text: "पर्चा इसी डिवाइस पर पढ़ा जाता है।", reviewed: false },
  "receipt.compare.placeServer": { text: "आपकी अनुमति से, दवाइयाँ पढ़ने के लिए इस पर्चे का पाठ Sva सर्वर पर भेजा जाएगा।", reviewed: false },
  "receipt.compare.consent": { text: "मैं इस पर्चे का पाठ Sva सर्वर पर भेजने की अनुमति देता या देती हूँ।", reviewed: false },
  "receipt.compare.run": { text: "मिलान करें", reviewed: false },
  "receipt.compare.running": { text: "मिलान हो रहा है", reviewed: false },
  "receipt.compare.failed": { text: "अभी मिलान नहीं हो सका। आप फिर भी हर बात देख सकते हैं।", reviewed: false },
  "receipt.compare.intro": { text: "यहाँ का चुनाव सिर्फ़ फ़ॉर्म भरता है। हर जानकारी आपको खुद जाँचनी होगी।", reviewed: false },
  "receipt.compare.said": { text: "जो कहा गया", reviewed: false },
  "receipt.compare.onPrescription": { text: "पर्चे पर", reviewed: false },
  "receipt.compare.notClear": { text: "साफ़ नहीं", reviewed: false },
  "receipt.compare.notGiven": { text: "नहीं दिया गया", reviewed: false },
  "receipt.compare.useSaid": { text: "जो कहा गया वह लें", reviewed: false },
  "receipt.compare.usePrescription": { text: "पर्चे वाला लें", reviewed: false },
  "receipt.compare.later": { text: "बाद में तय करें", reviewed: false },
  "receipt.compare.matches": { text: "पर्चे से मेल खाता है", reviewed: false },
  "receipt.compare.onlyVisit": { text: "इस पर्चे पर नहीं है", reviewed: false },
  "receipt.compare.onlyDocument": { text: "सिर्फ़ पर्चे पर, इस मुलाक़ात में नहीं", reviewed: false },
  "receipt.compare.noDifferences": { text: "चुनने के लिए कोई अंतर नहीं।", reviewed: false },
  "receipt.compare.changed": { text: "स्रोत बदल गया है। कृपया फिर से चुनें।", reviewed: false },
  "receipt.compare.chooseAgain": { text: "फिर से मिलान करें", reviewed: false },
  "receipt.compare.prefilled": { text: "पर्चे से भरा गया: {fields}। इन्हें पर्चे से मिलाकर देखें।", reviewed: false },
  "receipt.compare.checking": { text: "पर्चा जाँचा जा रहा है", reviewed: false },
  "receipt.compare.dropped": { one: "शब्द मेल न खाने से पर्चे का 1 सुझाव छोड़ा गया।", other: "शब्द मेल न खाने से पर्चे के {count} सुझाव छोड़े गए।", reviewed: false },
};
