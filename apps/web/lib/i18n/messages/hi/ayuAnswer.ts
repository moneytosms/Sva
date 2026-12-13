import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuAnswer";

export const hi: FeatureCatalog<K>["hi"] = {
  "ayu.answer.doseChange": {
    text: "मैं आपकी सत्यापित दवा योजना पढ़ सकती हूँ, लेकिन खुराक बदल या दवा बंद नहीं कर सकती। बदलाव के लिए डॉक्टर और सत्यापित पर्चा चाहिए। कृपया अपने डॉक्टर या फ़ार्मासिस्ट से बात करें। कुछ भी नहीं बदला गया।",
    reviewed: true,
  },
  "ayu.answer.clinical": {
    text: "मैं चिकित्सा सलाह नहीं दे सकती। कृपया अपने डॉक्टर या फ़ार्मासिस्ट से पूछें। कुछ भी नहीं बदला गया।",
    reviewed: true,
  },
  "ayu.answer.outOfScope": {
    text: "मैं यह अभी आवाज़ से नहीं कर सकती, और कुछ भी नहीं बदला गया। खुराक दर्ज करने या टालने के लिए, आज की खुराकों के बटन इस्तेमाल करें।",
    reviewed: true,
  },
  "ayu.answer.rephrase": {
    text: 'माफ़ कीजिए, मुझे समझ नहीं आया। कुछ भी नहीं बदला गया। आप पूछ सकते हैं: "{first}", "{second}" या "{third}"',
    reviewed: true,
  },
  "ayu.answer.notKept": {
    text: "ट्रांसक्रिप्ट नहीं रखा गया। केवल सत्यापित निर्देश और उनके उद्धृत शब्द सेव किए गए।",
    reviewed: true,
  },
  "ayu.answer.notConfirmed": {
    text: "यह एक याद दिलाना है। बुकिंग की पुष्टि नहीं हुई है।",
    reviewed: true,
  },
  "ayu.answer.todayNone": {
    text: "आज {name} के लिए सत्यापित दवा योजना में कोई खुराक तय नहीं है।",
    reviewed: true,
  },
  "ayu.answer.todayOne": { text: "आज {name} के लिए एक खुराक।", reviewed: true },
  "ayu.answer.todayMany": {
    one: "आज {name} के लिए {count} खुराकें।",
    other: "आज {name} के लिए {count} खुराकें।",
    reviewed: true,
  },
  "ayu.answer.todayHint": { text: "सूची स्क्रीन पर है।", reviewed: true },
  "ayu.answer.dayNone": { text: "{date} के लिए {name} की सत्यापित देखभाल योजना में कोई खुराक तय नहीं है।", reviewed: false },
  "ayu.answer.dayOne": { text: "{date} को {name} के लिए एक खुराक।", reviewed: false },
  "ayu.answer.dayMany": { text: "{date} को {name} के लिए {count} खुराकें।", reviewed: false },
  "ayu.answer.whichDay": { text: "आप किस दिन की बात कर रहे हैं?", reviewed: false },
  "ayu.answer.yesterdayOrTomorrow": { text: "गुज़रा कल या आने वाला कल?", reviewed: false },
  "ayu.answer.state.upcoming": { text: "आने वाली", reviewed: true },
  "ayu.answer.state.due": { text: "अभी का समय", reviewed: true },
  "ayu.answer.state.snoozed": { text: "टाली गई", reviewed: true },
  "ayu.answer.state.not_reported": {
    text: "रिपोर्ट नहीं की गई",
    reviewed: true,
  },
  "ayu.answer.state.taken": { text: "लेने की रिपोर्ट की गई", reviewed: true },
  "ayu.answer.state.skipped": { text: "छोड़ने की रिपोर्ट की गई", reviewed: true },
  "ayu.answer.snoozedUntil": { text: "{time} तक टाली गई", reviewed: true },
  "ayu.answer.at": { text: "{time} बजे", reviewed: true },
  "ayu.answer.reminder": { text: "याद दिलाने का समय {time}", reviewed: true },
  "ayu.answer.followNone": {
    text: "{name} के लिए कोई आने वाला फ़ॉलो-अप दर्ज नहीं है।",
    reviewed: true,
  },
  "ayu.answer.next": {
    text: "{name} का अगला फ़ॉलो-अप: {date}।",
    reviewed: true,
  },
  "ayu.answer.time": { text: "समय {time}।", reviewed: true },
  "ayu.answer.noTime": { text: "समय नहीं बताया गया।", reviewed: true },
  "ayu.answer.place": { text: "जगह: {place}।", reviewed: true },
  "ayu.answer.noPlace": { text: "जगह नहीं बताई गई।", reviewed: true },
  "ayu.answer.doctorWords": { text: "डॉक्टर के शब्द: {quotes}", reviewed: true },
  "ayu.answer.noQuote": { text: "कोई उद्धृत शब्द सेव नहीं हुआ।", reviewed: true },
  "ayu.answer.fromOn": { text: "{date} के परामर्श से।", reviewed: true },
  "ayu.answer.gone": {
    text: "इस डिवाइस पर अब मौजूद नहीं एक परामर्श से।",
    reviewed: true,
  },
  "ayu.answer.appliedSrc": {
    text: "ऐसे परामर्श से जिसका ट्रांसक्रिप्ट नहीं रखा गया ({date} को निर्देश लागू किए गए)।",
    reviewed: true,
  },
  "ayu.answer.cNone": {
    text: "{name} के लिए कोई परामर्श दर्ज नहीं है।",
    reviewed: true,
  },
  "ayu.answer.cApplied": {
    text: "{date} को निर्देश लागू किए गए एक परामर्श, {name} के लिए।",
    reviewed: true,
  },
  "ayu.answer.cOn": {
    text: "{label} का परामर्श, {name} के लिए।",
    reviewed: true,
  },
  "ayu.answer.unreadable": {
    text: "इस डिवाइस पर ट्रांसक्रिप्ट पढ़ा नहीं जा सका।",
    reviewed: true,
  },
  "ayu.answer.verifiedN": { text: "सत्यापित निर्देश: {count}।", reviewed: true },
  "ayu.answer.noVerified": {
    text: "इस परामर्श से कोई सत्यापित निर्देश सेव नहीं हुआ।",
    reviewed: true,
  },
  "ayu.answer.heard": {
    one: "ट्रांसक्रिप्ट से, सत्यापित नहीं: डॉक्टर के रूप में चिह्नित {count} पंक्तियाँ।",
    other: "ट्रांसक्रिप्ट से, सत्यापित नहीं: डॉक्टर के रूप में चिह्नित {count} पंक्तियाँ।",
    reviewed: true,
  },
  "ayu.answer.noDoctor": {
    text: "ट्रांसक्रिप्ट में कोई पंक्ति डॉक्टर के रूप में चिह्नित नहीं है।",
    reviewed: true,
  },
  "ayu.answer.heardHead": {
    text: "ट्रांसक्रिप्ट से, सत्यापित नहीं:",
    reviewed: true,
  },
  "ayu.answer.quoted": { text: "उद्धृत:", reviewed: true },
  "ayu.answer.details": { text: "विवरण स्क्रीन पर हैं।", reviewed: true },
  "ayu.answer.medicine": { text: "दवा:", reviewed: true },
  "ayu.answer.followUp": { text: "फ़ॉलो-अप:", reviewed: true },
  "ayu.answer.measurement": { text: "माप:", reviewed: true },
  "ayu.answer.noUnit": { text: "इकाई या लक्ष्य नहीं दिया गया।", reviewed: true },
  "ayu.answer.confirmedBooking": {
    text: "रिकॉर्ड में बुकिंग की पुष्टि दर्ज है।",
    reviewed: true,
  },
  "ayu.answer.chooseLead": {
    text: "{name} के {count} परामर्श हैं।",
    reviewed: true,
  },
  "ayu.answer.retry": {
    text: "यह किसी एक परामर्श से मेल नहीं खाया।",
    reviewed: true,
  },
  "ayu.answer.which": { text: "कौन सा?", reviewed: true },
  "ayu.answer.mostRecent": { text: "सबसे नया", reviewed: true },
  "ayu.answer.tap": {
    text: "कोई एक चुनें, या उसका नंबर या तारीख बोलें।",
    reviewed: true,
  },
  "ayu.answer.storedLabel": {
    text: "{date} (ट्रांसक्रिप्ट नहीं रखा गया)",
    reviewed: true,
  },
  "ayu.answer.appliedLabel": {
    text: "{date} को निर्देश लागू किए गए (ट्रांसक्रिप्ट नहीं रखा गया)",
    reviewed: true,
  },
  "ayu.answer.askGone": {
    text: "वह परामर्श अब इस डिवाइस पर नहीं है। कुछ नहीं बदला गया।",
    reviewed: true,
  },
  "ayu.answer.askFailed": {
    text: "Ayu अभी यह जाँच नहीं कर सका। कुछ नहीं बदला गया। फिर से कोशिश करें।",
    reviewed: true,
  },
  "ayu.answer.askTooLong": {
    text: "कम शब्दों में सवाल पूछें (अधिकतम {max} अक्षर)।",
    reviewed: true,
  },
  "ayu.answer.askReadFailed": {
    text: "इस डिवाइस पर आपकी देखभाल योजना नहीं पढ़ी जा सकी। कुछ नहीं बदला गया।",
    reviewed: true,
  },
};
