# Ask Ayu answers in Malayalam and Hindi (#32)

Status: pending review by @nidheerakesh. Not reviewed by a native clinician.

Ask Ayu now answers in the profile language (the locale of the question request). Every Malayalam and Hindi string lives in `apps/web/lib/ayu/answers.i18n.ts`; English stays in `apps/web/lib/ayu/answer.ts` and is unchanged (snapshot test in `apps/web/tests/ayu.test.ts`). The caption and the text sent to `/api/speak` are the same, in the same locale.

How to review: each row shows one template filled with sample values. Values in Latin script (`Meera`, `Metformin 500 mg, 1 tablet`, `Ward 3 OPD`, `blood sugar`, clock times, quoted doctor words) are stored values and are never translated. Frequency, weekday and meal words come from the approved #18 readback templates. Check that each sentence is natural, short and respectful, and that refusals keep their meaning: nothing was changed, contact your doctor or pharmacist, and for urgent help call 112.

Dates use `Intl.DateTimeFormat` with Latin digits. Node 22 (ICU 76.1) gives `2026, ഡിസംബർ 14, തിങ്കളാഴ്‌ച` and `सोमवार, 14 दिसंबर 2026`; Chrome 158 gives `2026 ഡിസംബർ 14, തിങ്കളാഴ്‌ച` (no comma after the year) and the same Hindi. Clock times stay `HH:MM` as stored.

Hindi sentences avoid gendered verbs for Ayu (no `सकती/सकता`). Product name Sva is written `സ്വ` / `स्व` as in the welcome phrase.

| key | English | Malayalam | Hindi |
| --- | --- | --- | --- |
| date (Intl, Latin digits) | Monday, 14 Dec 2026 | 2026, ഡിസംബർ 14, തിങ്കളാഴ്‌ച | सोमवार, 14 दिसंबर 2026 |
| state.upcoming | upcoming | വരാനുണ്ട് | आने वाली |
| state.due | due now | ഇപ്പോൾ കഴിക്കേണ്ട സമയം | अभी लेनी है |
| state.snoozed | snoozed | മാറ്റിവച്ചു | टाली गई |
| state.not_reported | not reported | രേഖപ്പെടുത്തിയിട്ടില്ല | दर्ज नहीं की गई |
| state.taken | reported taken | കഴിച്ചതായി രേഖപ്പെടുത്തി | लेना दर्ज है |
| state.skipped | reported skipped | ഒഴിവാക്കിയതായി രേഖപ്പെടുത്തി | छोड़ना दर्ज है |
| snoozedUntil | snoozed until 12:15 | 12:15 വരെ മാറ്റിവച്ചു | 12:15 तक टाली गई |
| at | at 08:00 | 08:00-ന് | 08:00 बजे |
| reminder (meal) | after breakfast, reminder 09:30 | പ്രാതലിന് ശേഷം, ഓർമ്മപ്പെടുത്തൽ 09:30-ന് | नाश्ते के बाद, रिमाइंडर 09:30 बजे |
| noneToday | No doses are scheduled today for Meera in the verified care plan. | Meera: സ്ഥിരീകരിച്ച കെയർ പ്ലാനിൽ ഇന്ന് ഡോസുകളൊന്നുമില്ല. | सत्यापित केयर प्लान में आज Meera के लिए कोई खुराक नहीं है। |
| todayHead (1) | One dose today for Meera. | Meera: ഇന്ന് ഒരു ഡോസ്. | आज Meera के लिए एक खुराक। |
| todayHead (n) | 6 doses today for Meera. | Meera: ഇന്ന് 6 ഡോസുകൾ. | आज Meera के लिए 6 खुराकें। |
| listOnScreen | The list is on the screen. | പട്ടിക സ്ക്രീനിൽ ഉണ്ട്. | सूची स्क्रीन पर है। |
| noFollowUp | No upcoming follow-up is recorded for Meera. | Meera: അടുത്ത ഫോളോ-അപ്പ് ഒന്നും രേഖപ്പെടുത്തിയിട്ടില്ല. | Meera के लिए कोई आने वाला फॉलो-अप दर्ज नहीं है। |
| followUpHead | Next follow-up for Meera: Monday, 14 Dec 2026. | Meera: അടുത്ത ഫോളോ-അപ്പ് 2026, ഡിസംബർ 14, തിങ്കളാഴ്‌ച. | Meera का अगला फॉलो-अप: सोमवार, 14 दिसंबर 2026। |
| time | Time 10:30 | സമയം 10:30 | समय 10:30 |
| noTime | No time was given | സമയം നൽകിയിട്ടില്ല | समय नहीं बताया गया |
| place | Place: Ward 3 OPD | സ്ഥലം: Ward 3 OPD | जगह: Ward 3 OPD |
| noPlace | No place was given | സ്ഥലം നൽകിയിട്ടില്ല | जगह नहीं बताई गई |
| confirmed | The record marks the booking as confirmed. | ബുക്കിംഗ് സ്ഥിരീകരിച്ചതായി രേഖയിലുണ്ട്. | रिकॉर्ड में बुकिंग पक्की दर्ज है। |
| notConfirmed (reminder not confirmed) | This is a reminder. The booking is not confirmed. | ഇതൊരു ഓർമ്മപ്പെടുത്തലാണ്. ബുക്കിംഗ് സ്ഥിരീകരിച്ചിട്ടില്ല. | यह एक रिमाइंडर है। बुकिंग पक्की नहीं है। |
| sourceGone | From a consultation that is no longer on this device. | ഉറവിടം: ഈ ഉപകരണത്തിൽ ഇപ്പോൾ ഇല്ലാത്ത ഒരു കൺസൾട്ടേഷൻ. | स्रोत: ऐसा परामर्श जो अब इस डिवाइस पर नहीं है। |
| sourceOn | From the consultation on Saturday, 28 Nov 2026. | ഉറവിടം: കൺസൾട്ടേഷൻ, 2026, നവംബർ 28, ശനിയാഴ്‌ച. | स्रोत: शनिवार, 28 नवंबर 2026 का परामर्श। |
| sourceApplied | From a consultation whose transcript was not kept (instructions applied on Friday, 20 Nov 2026). | ഉറവിടം: ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിക്കാത്ത ഒരു കൺസൾട്ടേഷൻ (നിർദ്ദേശങ്ങൾ ചേർത്തത് 2026, നവംബർ 20, വെള്ളിയാഴ്‌ച). | स्रोत: ऐसा परामर्श जिसकी ट्रांसक्रिप्ट नहीं रखी गई (निर्देश शुक्रवार, 20 नवंबर 2026 को जोड़े गए)। |
| doctorWords | The doctor's words: "Come back on 14 December." | ഡോക്ടറുടെ വാക്കുകൾ: "Come back on 14 December." | डॉक्टर के शब्द: "Come back on 14 December." |
| noQuote | No quote was saved. | ഉദ്ധരണി ഒന്നും സേവ് ചെയ്തിട്ടില്ല. | कोई उद्धरण सेव नहीं हुआ। |
| keptLabel | Saturday, 28 Nov 2026, 10:15 | 2026, നവംബർ 28, ശനിയാഴ്‌ച, 10:15 | शनिवार, 28 नवंबर 2026, 10:15 |
| statedLabel | Friday, 20 Nov 2026 (transcript not kept) | 2026, നവംബർ 20, വെള്ളിയാഴ്‌ച (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല) | शुक्रवार, 20 नवंबर 2026 (ट्रांसक्रिप्ट नहीं रखी गई) |
| appliedLabel | instructions applied on Friday, 20 Nov 2026 (transcript not kept) | നിർദ്ദേശങ്ങൾ ചേർത്തത് 2026, നവംബർ 20, വെള്ളിയാഴ്‌ച (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല) | निर्देश शुक्रवार, 20 नवंबर 2026 को जोड़े गए (ट्रांसक्रिप्ट नहीं रखी गई) |
| medicineTitle | Medicine: Metformin 500 mg, 1 tablet | മരുന്ന്: Metformin 500 mg, 1 tablet | दवा: Metformin 500 mg, 1 tablet |
| followUpTitle | Follow-up: Monday, 14 Dec 2026 | ഫോളോ-അപ്പ്: 2026, ഡിസംബർ 14, തിങ്കളാഴ്‌ച | फॉलो-अप: सोमवार, 14 दिसंबर 2026 |
| measurementTitle | Measurement: blood sugar | അളക്കേണ്ടത്: blood sugar | माप: blood sugar |
| freq (from #18) | Daily / Twice daily / Weekly | ദിവസേന / ദിവസം രണ്ടുതവണ / ആഴ്ചയിൽ ഒരിക്കൽ | रोज़ / दिन में दो बार / हफ़्ते में एक बार |
| noUnit | No unit or target given. | യൂണിറ്റോ ലക്ഷ്യമോ നൽകിയിട്ടില്ല. | कोई इकाई या लक्ष्य नहीं बताया गया। |
| appliedHead | A consultation with instructions applied on Friday, 20 Nov 2026, for Meera. | Meera: കൺസൾട്ടേഷൻ, നിർദ്ദേശങ്ങൾ ചേർത്തത് 2026, നവംബർ 20, വെള്ളിയാഴ്‌ച. | Meera का एक परामर्श, जिसके निर्देश शुक्रवार, 20 नवंबर 2026 को जोड़े गए। |
| keptHead | The consultation on Saturday, 28 Nov 2026, 10:15, for Meera. | Meera: കൺസൾട്ടേഷൻ, 2026, നവംബർ 28, ശനിയാഴ്‌ച, 10:15. | Meera का परामर्श, शनिवार, 28 नवंबर 2026, 10:15। |
| notKept (transcript not kept) | The transcript was not kept. Only the verified instructions and their quoted words were saved. | ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല. സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളും അവയുടെ ഉദ്ധരണികളും മാത്രമാണ് സേവ് ചെയ്തത്. | ट्रांसक्रिप्ट नहीं रखी गई। केवल सत्यापित निर्देश और उनके उद्धृत शब्द सेव किए गए। |
| unreadable | The transcript could not be read on this device. | ഈ ഉപകരണത്തിൽ ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കാൻ കഴിഞ്ഞില്ല. | इस डिवाइस पर ट्रांसक्रिप्ट पढ़ी नहीं जा सकी। |
| verifiedCount | Verified instructions: 3. | സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ: 3. | सत्यापित निर्देश: 3। |
| noneVerified | No verified instructions were saved from this consultation. | ഈ കൺസൾട്ടേഷനിൽ നിന്ന് സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളൊന്നും സേവ് ചെയ്തിട്ടില്ല. | इस परामर्श से कोई सत्यापित निर्देश सेव नहीं हुआ। |
| heardCount (1) | From the transcript, not verified: 1 line labeled as the doctor. | ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്: ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത 1 വരി. | ट्रांसक्रिप्ट से, सत्यापित नहीं: डॉक्टर के नाम से चिह्नित 1 पंक्ति। |
| heardCount (n) | From the transcript, not verified: 5 lines labeled as the doctor. | ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്: ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത 5 വരികൾ. | ट्रांसक्रिप्ट से, सत्यापित नहीं: डॉक्टर के नाम से चिह्नित 5 पंक्तियाँ। |
| noHeard | No transcript lines are labeled as the doctor. | ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വരികളൊന്നുമില്ല. | डॉक्टर के नाम से चिह्नित कोई पंक्ति नहीं है। |
| quoted | Quoted: | ഉദ്ധരണി: | उद्धरण: |
| heardLabel | From the transcript, not verified: | ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്: | ट्रांसक्रिप्ट से, सत्यापित नहीं: |
| detailsOnScreen | The details are on the screen. | വിശദാംശങ്ങൾ സ്ക്രീനിൽ ഉണ്ട്. | पूरी जानकारी स्क्रीन पर है। |
| noConsultation | No consultation is recorded for Meera. | Meera: കൺസൾട്ടേഷനുകളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല. | Meera का कोई परामर्श दर्ज नहीं है। |
| chooseLead | Meera has 3 consultations. | Meera: 3 കൺസൾട്ടേഷനുകൾ ഉണ്ട്. | Meera के 3 परामर्श दर्ज हैं। |
| retryLead | That did not match one consultation. | അത് ഒരു കൺസൾട്ടേഷനുമായും ചേരുന്നില്ല. | यह किसी एक परामर्श से मेल नहीं खाया। |
| which | Which one? | ഏതാണ് വേണ്ടത്? | कौन सा? |
| mostRecent (in caption) | , the most recent | , ഏറ്റവും പുതിയത് | , सबसे हाल का |
| tapHint | Tap one, or say its number or date. | ഒന്നിൽ തൊടുക, അല്ലെങ്കിൽ അതിന്റെ നമ്പറോ തീയതിയോ പറയുക. | किसी एक पर टैप करें, या उसका नंबर या तारीख बोलें। |
| doseChange (refusal) | I can read your verified care plan, but I can't change a dose or stop a medicine. A change needs your doctor and a verified prescription. Please contact your doctor or pharmacist. Nothing was changed. | സ്ഥിരീകരിച്ച കെയർ പ്ലാൻ എനിക്ക് വായിക്കാം. പക്ഷേ ഡോസ് മാറ്റാനോ മരുന്ന് നിർത്താനോ എനിക്ക് കഴിയില്ല. മാറ്റം വരുത്താൻ ഡോക്ടറും സ്ഥിരീകരിച്ച കുറിപ്പടിയും വേണം. ദയവായി ഡോക്ടറെയോ ഫാർമസിസ്റ്റിനെയോ ബന്ധപ്പെടുക. ഒന്നും മാറ്റിയിട്ടില്ല. | सत्यापित केयर प्लान यहाँ पढ़ा जा सकता है, लेकिन यहाँ से खुराक बदली नहीं जा सकती और दवा बंद नहीं की जा सकती। बदलाव के लिए आपके डॉक्टर और सत्यापित पर्चे की ज़रूरत है। कृपया अपने डॉक्टर या फार्मासिस्ट से संपर्क करें। कुछ भी नहीं बदला गया। |
| clinical (refusal) | I can't give medical advice. Please ask your doctor or pharmacist. Nothing was changed. | എനിക്ക് വൈദ്യോപദേശം നൽകാൻ കഴിയില്ല. ദയവായി ഡോക്ടറോടോ ഫാർമസിസ്റ്റിനോടോ ചോദിക്കുക. ഒന്നും മാറ്റിയിട്ടില്ല. | चिकित्सा सलाह देना मेरे लिए संभव नहीं है। कृपया अपने डॉक्टर या फार्मासिस्ट से पूछें। कुछ भी नहीं बदला गया। |
| outOfScope (refusal) | I can't do that by voice yet, and nothing was changed. To report or snooze a dose, use the buttons in Today's doses. | അത് ഇപ്പോൾ ശബ്ദത്തിലൂടെ ചെയ്യാൻ കഴിയില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഒരു ഡോസ് രേഖപ്പെടുത്താനോ മാറ്റിവയ്ക്കാനോ ഇന്നത്തെ ഡോസുകളിലെ ബട്ടണുകൾ ഉപയോഗിക്കുക. | यह अभी आवाज़ से नहीं हो सकता। कुछ भी नहीं बदला गया। खुराक दर्ज करने या टालने के लिए आज की खुराकों वाले बटन इस्तेमाल करें। |
| rephrase (didn't understand, also injection) | Sorry, I didn't understand that. Nothing was changed. You can ask: "What is due today?", "When is my next follow-up?" or "What did the doctor say?" | ക്ഷമിക്കണം, എനിക്ക് അത് മനസ്സിലായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഇങ്ങനെ ചോദിക്കാം: "ഇന്ന് ഏതൊക്കെ മരുന്ന് കഴിക്കണം?", "അടുത്ത അപ്പോയിന്റ്മെന്റ് എപ്പോഴാണ്?" അല്ലെങ്കിൽ "ഡോക്ടർ എന്താണ് പറഞ്ഞത്?" | माफ़ कीजिए, यह समझ नहीं आया। कुछ भी नहीं बदला गया। आप पूछ सकते हैं: "आज कौन सी दवा लेनी है?", "अगली अपॉइंटमेंट कब है?" या "डॉक्टर ने क्या कहा?" |
| gone | That consultation is no longer on this device. Nothing was changed. | ആ കൺസൾട്ടേഷൻ ഇപ്പോൾ ഈ ഉപകരണത്തിൽ ഇല്ല. ഒന്നും മാറ്റിയിട്ടില്ല. | वह परामर्श अब इस डिवाइस पर नहीं है। कुछ भी नहीं बदला गया। |
| panel.verifiedHeading | Verified instructions | സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ | सत्यापित निर्देश |
| panel.noneSaved | None were saved from this consultation. | ഈ കൺസൾട്ടേഷനിൽ നിന്ന് ഒന്നും സേവ് ചെയ്തിട്ടില്ല. | इस परामर्श से कुछ भी सेव नहीं हुआ। |
| panel.heardHeading | From the transcript, not verified | ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത് | ट्रांसक्रिप्ट से, सत्यापित नहीं |
| panel.heardHint | Exact words from lines labeled as the doctor. They were not checked against a prescription. | ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വരികളിലെ അതേ വാക്കുകൾ. ഇവ കുറിപ്പടിയുമായി ഒത്തുനോക്കിയിട്ടില്ല. | डॉक्टर के नाम से चिह्नित पंक्तियों के हूबहू शब्द। इन्हें पर्चे से मिलाकर नहीं देखा गया। |
| panel.more (1) | 1 more doctor line is in the transcript. | ഡോക്ടറുടെ 1 വരി കൂടി ട്രാൻസ്ക്രിപ്റ്റിൽ ഉണ്ട്. | ट्रांसक्रिप्ट में डॉक्टर की 1 और पंक्ति है। |
| panel.more (n) | 2 more doctor lines are in the transcript. | ഡോക്ടറുടെ 2 വരികൾ കൂടി ട്രാൻസ്ക്രിപ്റ്റിൽ ഉണ്ട്. | ट्रांसक्रिप्ट में डॉक्टर की 2 और पंक्तियाँ हैं। |
| panel.mostRecent | Most recent | ഏറ്റവും പുതിയത് | सबसे हाल का |
| panel.offline (offline note) | The Sva server could not be reached, so Sva answered on this device with the same basic rules. | സ്വ സെർവറിൽ എത്താൻ കഴിഞ്ഞില്ല. അതിനാൽ ഇതേ അടിസ്ഥാന നിയമങ്ങൾ ഉപയോഗിച്ച് ഈ ഉപകരണത്തിൽ തന്നെ മറുപടി നൽകി. | स्व सर्वर से संपर्क नहीं हो सका, इसलिए स्व ने इन्हीं बुनियादी नियमों से इसी डिवाइस पर जवाब दिया। |
| urgent.message | This may be an emergency. Seek emergency medical help now. In India, call 112. | ഇത് ഒരു അടിയന്തര സാഹചര്യമാകാം. ഉടൻ അടിയന്തര വൈദ്യസഹായം തേടുക. ഇന്ത്യയിൽ 112-ൽ വിളിക്കുക. | यह आपातकाल हो सकता है। तुरंत आपातकालीन चिकित्सा सहायता लें। भारत में 112 पर कॉल करें। |
| urgent.call | Call 112 | 112-ൽ വിളിക്കുക | 112 पर कॉल करें |
| urgent.disclaimer | This is not a diagnosis and Sva does not monitor you. | ഇത് രോഗനിർണയമല്ല. സ്വ നിങ്ങളെ നിരീക്ഷിക്കുന്നില്ല. | यह निदान नहीं है और स्व आपकी निगरानी नहीं करता। |
| urgent.nothingSaved | Nothing was saved. | ഒന്നും സേവ് ചെയ്തിട്ടില്ല. | कुछ भी सेव नहीं हुआ। |
| urgent.back | Back | തിരികെ | वापस |
