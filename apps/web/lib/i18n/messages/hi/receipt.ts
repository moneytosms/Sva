import type { FeatureCatalog } from "../../types";
import type { K } from "../en/receipt";

export const hi: FeatureCatalog<K>["hi"] = {
  "receipt.title": { text: "समीक्षा", reviewed: false },
  "receipt.common.selectInParagraph": {
    text: "ऊपर दिए गए ट्रांसक्रिप्ट के एक पैराग्राफ़ के अंदर के शब्द चुनें, फिर बटन दोबारा दबाएँ।",
    reviewed: false,
  },
  "receipt.common.suggestUnavailable": {
    text: "अभी सुझाव उपलब्ध नहीं हैं।",
    reviewed: false,
  },
  "receipt.common.selectYourself": {
    text: "{error} ट्रांसक्रिप्ट के शब्द खुद चुनें।",
    reviewed: false,
  },
  "receipt.common.useWords": { text: "चुने गए शब्द इस्तेमाल करें", reviewed: false },
  "receipt.common.remove": { text: "हटाएँ", reviewed: false },
  "receipt.common.useWordsFor": {
    text: "{label} के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: false,
  },
  "receipt.common.removeWordsFor": {
    text: "{label} के लिए शब्द हटाएँ",
    reviewed: false,
  },
  "receipt.common.notSpecified": { text: "बताया नहीं गया", reviewed: false },
  "receipt.common.notSaid": { text: "कहा नहीं गया", reviewed: false },
  "receipt.common.revision": {
    text: "संशोधन {rev} · {speaker}",
    reviewed: false,
  },
  "receipt.common.checkEachField": {
    text: "हर जानकारी जाँचें",
    reviewed: false,
  },
  "receipt.common.confirmSpeaker": {
    text: "सहेजने से पहले पक्का करें कि यह किसने कहा",
    reviewed: true,
  },
  "receipt.common.couldntSave": {
    text: "सहेजा नहीं जा सका। कुछ भी नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.common.alreadySaved": {
    text: "यह पहले से ही देखभाल योजना में है। इसे दोबारा नहीं जोड़ा गया।",
    reviewed: true,
  },
  "receipt.common.openTranscript": { text: "ट्रांसक्रिप्ट खोलें", reviewed: false },
  "receipt.common.reading": {
    text: "ट्रांसक्रिप्ट पढ़ा जा रहा है",
    reviewed: false,
  },
  "receipt.common.suggest": { text: "ट्रांसक्रिप्ट से सुझाएँ", reviewed: false },
  "receipt.common.careReceipt": { text: "देखभाल रसीद", reviewed: false },
  "receipt.common.labelValue": { text: "{label}: {value}", reviewed: false },
  "receipt.common.chooseHowConfirm": {
    text: "इसे कैसे पक्का किया, यह चुनें और हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.common.dropped": {
    one: "ट्रांसक्रिप्ट के इस संस्करण से उद्धृत शब्द मेल नहीं खाते, इसलिए 1 सुझाव छोड़ा गया।",
    other:
      "ट्रांसक्रिप्ट के इस संस्करण से उद्धृत शब्द मेल नहीं खाते, इसलिए {count} सुझाव छोड़े गए।",
    reviewed: false,
  },
  "receipt.common.unused": {
    one: "पैराग्राफ़ {list} के कुछ शब्द सुझावों के लिए इस्तेमाल नहीं हुए (समर्थित निर्देश नहीं है, या ऐप को कहा गया पाठ है)। इसे खुद पढ़ें।",
    other:
      "पैराग्राफ़ {list} के कुछ शब्द सुझावों के लिए इस्तेमाल नहीं हुए (समर्थित निर्देश नहीं है, या ऐप को कहा गया पाठ है)। इन्हें खुद पढ़ें।",
    reviewed: false,
  },
  "receipt.method.legendVerify": { text: "इसे कैसे सत्यापित किया?", reviewed: true },
  "receipt.method.legendConfirm": {
    text: "इसकी पुष्टि कैसे की?",
    reviewed: true,
  },
  "receipt.method.prescriptionShort": {
    text: "लिखे हुए पर्चे से मिलान किया",
    reviewed: true,
  },
  "receipt.method.prescriptionLong": {
    text: "मैंने लिखे हुए पर्चे से मिलान किया।",
    reviewed: true,
  },
  "receipt.method.clinician": {
    text: "चिकित्सक ने मेरे साथ इसकी पुष्टि की।",
    reviewed: true,
  },
  "receipt.state.savedInVisits": {
    text: "विज़िट में सहेजा गया",
    reviewed: true,
  },
  "receipt.state.readyToSave": {
    text: "सत्यापित · सहेजा जा सकता है",
    reviewed: true,
  },
  "receipt.state.needsConfirmation": { text: "पुष्टि ज़रूरी है", reviewed: true },
  "receipt.state.needsVerification": { text: "सत्यापन ज़रूरी है", reviewed: true },
  "receipt.field.name": { text: "दवा का नाम", reviewed: false },
  "receipt.field.strength": { text: "ताकत", reviewed: false },
  "receipt.field.dose": { text: "खुराक", reviewed: false },
  "receipt.field.frequency": { text: "कितनी बार", reviewed: false },
  "receipt.field.frequencyShort": { text: "आवृत्ति", reviewed: false },
  "receipt.field.weekday": { text: "हफ़्ते का दिन", reviewed: false },
  "receipt.field.mealTiming": { text: "खाने के साथ का समय", reviewed: false },
  "receipt.field.explicitTimes": { text: "घड़ी का समय", reviewed: false },
  "receipt.field.startDate": { text: "शुरू होने की तारीख", reviewed: false },
  "receipt.field.fuDate": { text: "तारीख", reviewed: false },
  "receipt.field.fuTime": { text: "समय", reviewed: false },
  "receipt.field.fuFacility": { text: "जगह", reviewed: false },
  "receipt.field.msMetric": { text: "क्या मापना है", reviewed: false },
  "receipt.field.msTiming": { text: "कब", reviewed: false },
  "receipt.missing.name": { text: "दवा का नाम", reviewed: false },
  "receipt.missing.dose": { text: "खुराक", reviewed: false },
  "receipt.missing.frequency": { text: "कितनी बार", reviewed: false },
  "receipt.missing.weekday": { text: "हफ़्ते का दिन", reviewed: false },
  "receipt.missing.timing": { text: "समय", reviewed: false },
  "receipt.block.selectWords": {
    text: "{field}: ट्रांसक्रिप्ट में वे शब्द चुनें जो यह बात कहते हैं।",
    reviewed: true,
  },
  "receipt.block.doctorVerify": {
    text: "आपके चुने हुए पैराग्राफ़ को ट्रांसक्रिप्ट में डॉक्टर के रूप में चिह्नित करें। केवल डॉक्टर के निर्देशों का ही सत्यापन किया जा सकता है।",
    reviewed: true,
  },
  "receipt.block.doctorConfirm": {
    text: "आपके चुने हुए पैराग्राफ़ को ट्रांसक्रिप्ट में डॉक्टर के रूप में चिह्नित करें। केवल डॉक्टर के निर्देशों की ही पुष्टि की जा सकती है।",
    reviewed: true,
  },
  "receipt.block.keepLimit": {
    text: "हर जानकारी 200 अक्षरों से कम रखें।",
    reviewed: true,
  },
  "receipt.explain.attested": {
    text: "'नहीं बताया गया' के रूप में चिह्नित जानकारी सहित हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.medMissing": {
    text: "दवा का नाम, खुराक और कितनी बार लेनी है, यह बताना ज़रूरी है। हफ़्ते में एक बार ली जाने वाली दवा के लिए दिन भी बताना ज़रूरी है।",
    reviewed: true,
  },
  "receipt.explain.twiceSlots": {
    text: "दिन में दो बार लेने के लिए पर्चे में दिए गए दोनों समय ज़रूरी हैं।",
    reviewed: true,
  },
  "receipt.explain.timesMatch": {
    text: "घड़ी के समयों की संख्या, दवा कितनी बार लेनी है, उससे मेल खानी चाहिए (रोज़ या हफ़्ते में एक बार के लिए 1; दिन में दो बार के लिए 2)।",
    reviewed: true,
  },
  "receipt.explain.timingRequired": {
    text: "खाने के साथ लेने का समय या पर्चे में दिया गया समय जोड़ें।",
    reviewed: true,
  },
  "receipt.explain.ambiguous": {
    text: "एक जानकारी स्पष्ट नहीं है। सत्यापन करने से पहले उसे ठीक करें।",
    reviewed: true,
  },
  "receipt.explain.unsupported": {
    text: "यह समय-सारणी समर्थित नहीं है। इसे लंबित रखें और चिकित्सक से पूछें।",
    reviewed: true,
  },
  "receipt.explain.doctorOnly": {
    text: "केवल डॉक्टर के रूप में चिह्नित पाठ के आधार पर ही किसी निर्देश को सत्यापित किया जा सकता है।",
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
    text: "यह संस्करण पुराना है। कुछ भी नहीं बदला गया।",
    reviewed: true,
  },
  "receipt.explain.profileChanged": {
    text: "सक्रिय प्रोफ़ाइल बदल गई। कुछ भी सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.explain.medFallback": {
    text: "इस दवा का अभी सत्यापन नहीं हो सकता। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.fuMissing": {
    text: "फ़ॉलो-अप की तारीख ज़रूरी है।",
    reviewed: true,
  },
  "receipt.explain.fuRelative": {
    text: "तारीख, परामर्श की तारीख और बताए गए अंतराल के हिसाब से सही नहीं है। दोनों जाँचें।",
    reviewed: true,
  },
  "receipt.explain.fuFallback": {
    text: "इस फ़ॉलो-अप की अभी पुष्टि नहीं हो सकती। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.msMissing": {
    text: "क्या मापना है और कितनी बार मापना है, यह बताना ज़रूरी है।",
    reviewed: true,
  },
  "receipt.explain.msWeekly": {
    text: "हफ़्ते में एक बार किए जाने वाले माप के काम अभी समर्थित नहीं हैं, क्योंकि हफ़्ते का दिन दर्ज नहीं किया जा सकता। इसे लंबित रखें और चिकित्सक से पूछें।",
    reviewed: true,
  },
  "receipt.explain.msFallback": {
    text: "इस माप के काम की अभी पुष्टि नहीं हो सकती। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.explain.notePatient": {
    text: "मरीज़ के अपने बयान के रूप में रखने के लिए इस पैराग्राफ़ को ट्रांसक्रिप्ट में मरीज़ के रूप में चिह्नित करें।",
    reviewed: true,
  },
  "receipt.explain.noteOther": {
    text: "यह नोट किसी दूसरी प्रोफ़ाइल का है। कुछ भी सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.explain.noteFallback": {
    text: "यह नोट सहेजा नहीं जा सका। कुछ भी सहेजा नहीं गया।",
    reviewed: true,
  },
  "receipt.med.heading": { text: "जाँचने वाली दवा", reviewed: false },
  "receipt.med.section": { text: "दवा", reviewed: false },
  "receipt.med.possible": { text: "{count} संभावित दवाएँ", reviewed: false },
  "receipt.med.inCarePlan": { text: "देखभाल योजना में", reviewed: false },
  "receipt.med.checking": {
    text: "ट्रांसक्रिप्ट जाँचा जा रहा है…",
    reviewed: false,
  },
  "receipt.med.stillNeeded": { text: "अभी ज़रूरी: {list}", reviewed: false },
  "receipt.med.stillNeededFooter": {
    text: "अभी ज़रूरी: {list}।",
    reviewed: false,
  },
  "receipt.med.chooseOne": { text: "जाँचने के लिए एक चुनें", reviewed: false },
  "receipt.med.reviewOrAdd": {
    text: "ट्रांसक्रिप्ट से विवरण देखें या जोड़ें",
    reviewed: false,
  },
  "receipt.med.addMedicine": { text: "दवा जोड़ें", reviewed: false },
  "receipt.med.reviewMedicine": { text: "दवा देखें", reviewed: false },
  "receipt.med.reviewNext": { text: "सुझाई गई अगली दवा देखें", reviewed: false },
  "receipt.med.noMedication": {
    text: "कोई दवा नहीं मिली। आप विवरण लिख सकते हैं और ट्रांसक्रिप्ट के शब्द जोड़ सकते हैं।",
    reviewed: false,
  },
  "receipt.med.chooseToReview": {
    text: "जाँचने के लिए एक दवा चुनें।",
    reviewed: false,
  },
  "receipt.med.suggestedCheck": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। हर जानकारी जाँचें।",
    reviewed: true,
  },
  "receipt.med.unnamed": { text: "बिना नाम की दवा {n}", reviewed: false },
  "receipt.med.unclear": {
    text: "{field} ट्रांसक्रिप्ट में अस्पष्ट है ({quote})। उसे खाली छोड़ा गया। नुस्खा जाँचें।",
    reviewed: false,
  },
  "receipt.med.editDetails": { text: "दवा का विवरण बदलें", reviewed: false },
  "receipt.med.enterMissing": {
    text: "छूटे हुए विवरण भरें और ट्रांसक्रिप्ट के सटीक शब्द जोड़ें।",
    reviewed: false,
  },
  "receipt.med.nameLabel": {
    text: "दवा का नाम, जैसा कहा गया",
    reviewed: false,
  },
  "receipt.med.namePlaceholder": { text: "Metformin", reviewed: false },
  "receipt.med.strengthAmount": { text: "ताकत की मात्रा", reviewed: false },
  "receipt.med.strengthUnit": { text: "ताकत की यूनिट", reviewed: false },
  "receipt.med.unitMg": { text: "mg", reviewed: false },
  "receipt.med.unitTablet": { text: "tablet", reviewed: false },
  "receipt.med.doseEach": { text: "हर बार की खुराक", reviewed: false },
  "receipt.med.doseAmount": { text: "खुराक की मात्रा", reviewed: false },
  "receipt.med.doseUnit": { text: "खुराक की यूनिट", reviewed: false },
  "receipt.med.withMeals": { text: "खाने के साथ", reviewed: false },
  "receipt.med.mealTimingAria": {
    text: "पहले, बाद में या साथ",
    reviewed: false,
  },
  "receipt.med.mealAria": { text: "भोजन", reviewed: false },
  "receipt.med.clockTimes": {
    text: "घड़ी का समय, अगर दिया गया हो",
    reviewed: false,
  },
  "receipt.med.startDate": {
    text: "शुरू होने की तारीख, अगर दी गई हो",
    reviewed: false,
  },
  "receipt.med.notStated": { text: "बताया नहीं गया", reviewed: false },
  "receipt.med.inPlan": { text: "{name} की देखभाल योजना में", reviewed: false },
  "receipt.med.inThisProfile": {
    text: "इस प्रोफ़ाइल की देखभाल योजना में",
    reviewed: false,
  },
  "receipt.med.appearsNow": {
    text: "यह अब आज और दवाइयों में दिखेगा।",
    reviewed: false,
  },
  "receipt.med.versionLine": {
    text: "देखभाल योजना में · संस्करण {version}",
    reviewed: false,
  },
  "receipt.med.tickNote": {
    text: "पर्चे से मिलान करने या चिकित्सक से पुष्टि होने के बाद ही हर जानकारी पर निशान लगाएँ।",
    reviewed: true,
  },
  "receipt.med.correctionWarn": {
    text: "यह मौजूदा दवा में सुधार है। सहेजने पर संस्करण {next} बनेगा और संस्करण {applied} हट जाएगा। हर जानकारी फिर से जाँचें।",
    reviewed: true,
  },
  "receipt.med.saveCorrection": {
    text: "सुधार को संस्करण {version} के रूप में सहेजें",
    reviewed: false,
  },
  "receipt.med.addToPlan": {
    text: "{name} की देखभाल योजना में जोड़ें",
    reviewed: false,
  },
  "receipt.med.addToThisPlan": {
    text: "इस प्रोफ़ाइल की देखभाल योजना में जोड़ें",
    reviewed: false,
  },
  "receipt.med.correctThis": { text: "यह दवा सुधारें", reviewed: false },
  "receipt.med.confirmFirst": {
    text: "हर जानकारी की पुष्टि करें और यह दवा जोड़ने से पहले चुनें कि उसका सत्यापन कैसे किया गया।",
    reviewed: true,
  },
  "receipt.med.added": {
    text: "{name} की देखभाल योजना में 1 दवा जोड़ी गई।",
    reviewed: false,
  },
  "receipt.med.version": {
    text: "संस्करण {version} अब सक्रिय है। संस्करण {prev} इतिहास में रखा गया है।",
    reviewed: false,
  },
  "receipt.med.problemFallback": {
    text: "मान जाँचें: संख्याएँ धनात्मक होनी चाहिए, समय 08:00 जैसा हो।",
    reviewed: false,
  },
  "receipt.med.suggestedDetails": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। हर जानकारी जाँचें।",
    reviewed: false,
  },
  "receipt.weekday.mon": { text: "सोम", reviewed: false },
  "receipt.weekday.tue": { text: "मंगल", reviewed: false },
  "receipt.weekday.wed": { text: "बुध", reviewed: false },
  "receipt.weekday.thu": { text: "गुरु", reviewed: false },
  "receipt.weekday.fri": { text: "शुक्र", reviewed: false },
  "receipt.weekday.sat": { text: "शनि", reviewed: false },
  "receipt.weekday.sun": { text: "रवि", reviewed: false },
  "receipt.timing.before": { text: "पहले", reviewed: false },
  "receipt.timing.after": { text: "बाद में", reviewed: false },
  "receipt.timing.with": { text: "साथ", reviewed: false },
  "receipt.meal.breakfast": { text: "नाश्ता", reviewed: false },
  "receipt.meal.lunch": { text: "दोपहर का खाना", reviewed: false },
  "receipt.meal.dinner": { text: "रात का खाना", reviewed: false },
  "receipt.meal.food": { text: "खाना", reviewed: false },
  "receipt.freq.daily": { text: "रोज़", reviewed: false },
  "receipt.freq.twice": { text: "दिन में दो बार", reviewed: false },
  "receipt.freq.weekly": { text: "हफ़्ते में एक बार", reviewed: false },
  "receipt.ms.heading": {
    text: "इस ट्रांसक्रिप्ट से मापन कार्य जोड़ें",
    reviewed: false,
  },
  "receipt.ms.hint": {
    text: "डॉक्टर के अपने शब्द इस्तेमाल करें। जो यूनिट या लक्ष्य डॉक्टर ने नहीं बताए, उन्हें छोड़ दें; Sva उन्हें कभी नहीं भरता।",
    reviewed: false,
  },
  "receipt.ms.timingLabel": {
    text: "कब (जैसा डॉक्टर ने कहा, अगर बताया गया हो)",
    reviewed: false,
  },
  "receipt.ms.timingPlaceholder": { text: "हर सुबह", reviewed: false },
  "receipt.ms.added": {
    text: "{name} की देखभाल योजना में मापन कार्य जोड़ा गया।",
    reviewed: false,
  },
  "receipt.ms.taskLine": { text: "मापन कार्य · {state}", reviewed: false },
  "receipt.ms.unitTarget": { text: "यूनिट और लक्ष्य", reviewed: false },
  "receipt.ms.notGiven": { text: "परामर्श में नहीं दिया गया", reviewed: false },
  "receipt.ms.addTask": { text: "मापन कार्य जोड़ें", reviewed: false },
  "receipt.ms.useWordsFor": {
    text: "मापन ({label}) के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: false,
  },
  "receipt.ms.removeWordsFor": {
    text: "मापन ({label}) के लिए शब्द हटाएँ",
    reviewed: false,
  },
  "receipt.fu.openTranscript": {
    text: "ट्रांसक्रिप्ट खोलें, एक पैराग्राफ़ के अंदर के शब्द चुनें, फिर बटन दोबारा दबाएँ।",
    reviewed: false,
  },
  "receipt.fu.saved": {
    text: "{name} के लिए फ़ॉलो-अप रिमाइंडर सहेजा गया: {date}। यह बुकिंग नहीं है।",
    reviewed: false,
  },
  "receipt.fu.alreadySaved": {
    text: "पहले से सहेजा गया है। दोबारा नहीं जोड़ा गया।",
    reviewed: false,
  },
  "receipt.fu.heading": { text: "फ़ॉलो-अप", reviewed: false },
  "receipt.fu.dateNeeds": { text: "तारीख स्पष्ट करनी होगी", reviewed: false },
  "receipt.fu.checkDate": {
    text: "रिमाइंडर सहेजने से पहले तारीख जाँचें",
    reviewed: false,
  },
  "receipt.fu.openVisits": { text: "विज़िट खोलें", reviewed: false },
  "receipt.fu.review": { text: "फ़ॉलो-अप देखें", reviewed: false },
  "receipt.fu.addFromTranscript": {
    text: "इस ट्रांसक्रिप्ट से फ़ॉलो-अप जोड़ें",
    reviewed: false,
  },
  "receipt.fu.hint": {
    text: "डॉक्टर ने कब वापस आने को कहा, वह दर्ज करें। हर जानकारी के लिए ट्रांसक्रिप्ट के सटीक शब्द चुनें। इससे रिमाइंडर सहेजा जाता है, बुकिंग नहीं।",
    reviewed: false,
  },
  "receipt.fu.suggestedFrom": {
    text: "ट्रांसक्रिप्ट से सुझाया गया। अंतराल या हफ़्ते के दिन के रूप में बताई गई तारीखें {date} के परामर्श से गिनी गईं। हर जानकारी जाँचें।",
    reviewed: false,
  },
  "receipt.fu.noneFound": {
    text: "कोई फ़ॉलो-अप नहीं मिला। ट्रांसक्रिप्ट के शब्द खुद चुनें।",
    reviewed: false,
  },
  "receipt.fu.unclear": {
    text: "{field} ट्रांसक्रिप्ट में अस्पष्ट है ({quote})। उसे खाली छोड़ा गया। लिखा हुआ नोट जाँचें या क्लिनिक से पूछें।",
    reviewed: false,
  },
  "receipt.fu.howDate": { text: "तारीख कैसे बताई गई?", reviewed: false },
  "receipt.fu.intervalExample": {
    text: "अंतराल के रूप में, जैसे “दो हफ़्ते में”",
    reviewed: false,
  },
  "receipt.fu.asDate": { text: "कैलेंडर तारीख के रूप में", reviewed: false },
  "receipt.fu.interval": { text: "अंतराल", reviewed: false },
  "receipt.fu.intervalAmount": { text: "अंतराल की मात्रा", reviewed: false },
  "receipt.fu.intervalUnit": { text: "अंतराल की यूनिट", reviewed: false },
  "receipt.unit.days": { text: "दिन", reviewed: false },
  "receipt.unit.weeks": { text: "हफ़्ते", reviewed: false },
  "receipt.fu.consultDate": { text: "परामर्श की तारीख", reviewed: false },
  "receipt.fu.intervalNote": {
    text: "अंतराल इसी तारीख से {tz} समय-क्षेत्र में कैलेंडर दिन गिनता है। अगर ट्रांसक्रिप्ट बाद में टाइप किया गया था तो इसे बदलें।",
    reviewed: false,
  },
  "receipt.fu.followUpDate": { text: "फ़ॉलो-अप की तारीख", reviewed: false },
  "receipt.fu.relative": {
    text: "{consultDate} से {amount} {unit} बाद {date} है।",
    reviewed: false,
  },
  "receipt.fu.timeOnly": {
    text: "समय (अगर डॉक्टर ने दिया हो तभी)",
    reviewed: false,
  },
  "receipt.fu.placeOnly": {
    text: "जगह (अगर बताई गई हो तभी)",
    reviewed: false,
  },
  "receipt.fu.dateOnlyNote": { text: "(सिर्फ़ तारीख)", reviewed: false },
  "receipt.fu.problemFallback": {
    text: "मान जाँचें: समय 10:30 जैसा हो।",
    reviewed: false,
  },
  "receipt.fu.reminderLine": {
    text: "फ़ॉलो-अप रिमाइंडर · {state}",
    reviewed: false,
  },
  "receipt.fu.saveReminder": { text: "फ़ॉलो-अप रिमाइंडर सहेजें", reviewed: false },
  "receipt.fu.useWordsFor": {
    text: "फ़ॉलो-अप ({label}) के लिए चुने गए शब्द इस्तेमाल करें",
    reviewed: false,
  },
  "receipt.fu.removeWordsFor": {
    text: "फ़ॉलो-अप ({label}) के लिए शब्द हटाएँ",
    reviewed: false,
  },
  "receipt.note.kept": {
    text: "नोट समीक्षा के लिए रखा गया। देखभाल योजना में कुछ नहीं जोड़ा गया।",
    reviewed: false,
  },
  "receipt.note.alreadyKept": {
    text: "यह नोट पहले से रखा गया है। दोबारा नहीं सहेजा गया।",
    reviewed: false,
  },
  "receipt.note.couldntKeep": {
    text: "सेव नहीं हो सका। कुछ नहीं रखा गया।",
    reviewed: false,
  },
  "receipt.note.heading": {
    text: "इस ट्रांसक्रिप्ट से एक नोट रखें",
    reviewed: false,
  },
  "receipt.note.hint": {
    text: "जीवनशैली की सलाह, मरीज़ ने जो कहा, या कोई अस्पष्ट निर्देश, इनके लिए। नोट में वही सटीक शब्द रहेंगे जो आप चुनेंगे। {safe}",
    reviewed: false,
  },
  "receipt.note.safe": {
    text: "नोट देखभाल योजना को कभी नहीं बदलते। वे दवा तय नहीं करते, रिमाइंडर नहीं लगाते और खुराक दर्ज नहीं करते।",
    reviewed: false,
  },
  "receipt.note.wordsLabel": { text: "ट्रांसक्रिप्ट के शब्द", reviewed: false },
  "receipt.note.kindQuestion": {
    text: "यह किस तरह का नोट है?",
    reviewed: false,
  },
  "receipt.note.label": { text: "नोट", reviewed: false },
  "receipt.note.kindNotChosen": {
    text: "प्रकार नहीं चुना गया",
    reviewed: false,
  },
  "receipt.note.keptNotAdded": {
    text: "समीक्षा के लिए रखा गया, देखभाल योजना में नहीं जोड़ा गया",
    reviewed: false,
  },
  "receipt.note.keepNote": { text: "नोट रखें", reviewed: false },
  "receipt.note.keptList": {
    text: "समीक्षा के लिए रखे गए नोट",
    reviewed: false,
  },
  "receipt.note.keptBadge": { text: "समीक्षा के लिए रखा गया", reviewed: false },
  "receipt.note.selectButton": {
    text: "ट्रांसक्रिप्ट के सटीक शब्द चुनें, फिर चुने गए शब्द इस्तेमाल करें दबाएँ।",
    reviewed: false,
  },
  "receipt.note.maxChars": {
    text: "एक नोट के लिए {max} अक्षर या उससे कम चुनें।",
    reviewed: false,
  },
  "receipt.note.chooseKind": {
    text: "यह किस तरह का नोट है, चुनें।",
    reviewed: false,
  },
  "receipt.note.useWordsAria": {
    text: "इस नोट के लिए चुने हुए शब्द उपयोग करें",
    reviewed: false,
  },
  "receipt.note.removeWordsAria": {
    text: "इस नोट के लिए शब्द हटाएँ",
    reviewed: false,
  },
  "receipt.noteKind.lifestyle": { text: "जीवनशैली की सलाह", reviewed: false },
  "receipt.noteKind.patient_statement": {
    text: "मरीज़ का अपना कथन",
    reviewed: false,
  },
  "receipt.noteKind.uncertain": {
    text: "अस्पष्ट या अनसुलझा निर्देश",
    reviewed: false,
  },
  "receipt.read.loading": {
    text: "Ayu की आवाज़ तैयार की जा रही है।",
    reviewed: false,
  },
  "receipt.read.playing": {
    text: "Ayu यह प्रस्ताव ज़ोर से पढ़ रही है।",
    reviewed: false,
  },
  "receipt.read.stop": { text: "रोकें", reviewed: false },
  "receipt.read.play": { text: "चलाएँ", reviewed: false },
  "receipt.read.again": { text: "फिर से ज़ोर से पढ़ें", reviewed: false },
  "receipt.read.readAloud": { text: "ज़ोर से पढ़ें", reviewed: false },
  "receipt.read.hintNamed": {
    text: "ज़ोर से पढ़ना जाँच नहीं है। नीचे हर जानकारी जाँचें।",
    reviewed: false,
  },
  "receipt.read.hintNoName": {
    text: "ज़ोर से पढ़ने के लिए दवा का नाम जोड़ें।",
    reviewed: false,
  },
  "receipt.read.changed": {
    text: "ज़ोर से पढ़ने के बाद बदलाव हुआ। फिर से पढ़ें।",
    reviewed: false,
  },
};
