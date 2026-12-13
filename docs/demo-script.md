# Sva judge demo script (2 to 3 minutes)

This is the exact path that `apps/web/e2e/demo-path.spec.ts` runs on every pull request, in English and in Malayalam. If you change a step here, change the spec in the same pull request. The longer rehearsal and the voice-mode walk-through stay in `docs/demo.md`.

The ask from the judges: complete the core task live, then show the strongest feature. Here the core task is "a doctor's words become a care plan the patient checks and follows". The strongest feature is "Ayu helps, but safety never depends on a model": typed and spoken questions are answered on the phone, the 112 message comes first, and nothing enters the plan unless the patient ticks every field.

## Before you start (once, 2 minutes before)

1. Open a fresh browser window with no saved data: a guest or incognito window in Chrome, on a phone or on a laptop narrowed to phone width. The Android APK works the same way after a fresh install.
2. Go to the Sva address (the early-access host in `README.md`, or `https://localhost` on a laptop running `docker compose up --build`).
3. Do not sign in. Nothing in this script needs an account.
4. Keep this page open on a second screen so you can copy the typed lines.
5. Every Ayu step below is typed. Speaking also works on the Sva server, but typing is the version that never fails in a noisy hall, so start typed and speak only if the room is quiet.

All data in the demo is the fictional sample profile Meera. Never type a real name or number.

## The run (English, about 2 minutes 30 seconds)

| Time | Tap or type | Say |
| --- | --- | --- |
| 0:00 | The welcome screen shows "Welcome to Sva". Pick **English**, tap **Start**. | "Sva turns what the doctor said into a care plan an older patient can check and follow, in her language, with her records on her own phone." |
| 0:10 | Tap **Explore with sample data**, then **I will type instead**. | "This is Meera, a fictional patient with blood pressure and diabetes. Her son Arjun helps from another city." |
| 0:20 | Today shows Amlodipine and Atorvastatin. Tap **Talk to Ayu**. If a text box is not showing, tap **Type instead**. Type `What medicines do I take today?` and tap **Send**. | "She asks Ayu the question older patients ask most. This answer comes from rules on the phone, with no outside AI and no network." |
| 0:35 | A card lists today's doses. Tap **Switch to app**. On Today, tap **Report** on a dose, choose **I took it**, **Next**, **Save report**. | "She reports her dose herself. Sva says 'self-reported'; it never claims to know more than she told it." |
| 0:55 | Open the consultation screen: on a laptop, **Record consultation** in the left sidebar; on a phone, ask Ayu `Open consultation`, or add `/consultation/` to the address. Tap **Type or use a demo**. In **Transcript**, paste: `Continue Metformin 500 mg, one tablet after breakfast every day.` Tap **Add the transcript**. | "Now the core task: what the doctor said. In the clinic she records; here I type the doctor's line so the demo cannot fail on the hall's noise." |
| 1:15 | Tap **Open transcript**, **Edit transcript**, set **Paragraph 1 speaker** to **Doctor**, tap **Save as revision 2**. | "Only the doctor's words can become instructions, so she marks who spoke." |
| 1:25 | Tap **Review this visit**, then **Start**. The name box shows Metformin. Tap **Next**. Point at the disabled **Next**. Tick every field, choose **Checked against the written prescription**, tap **Next**, then **Add to Meera's care plan**, then **Finish**. | "Every field sits next to the exact words it came from. Nothing reaches her plan until she ticks each one. Model confidence is never verification." |
| 1:55 | Go back to Today, tap **Talk to Ayu**, type `Find a hospital in Kottayam.` and tap **Send**. | "Ayu also finds care near her, from a list of Kerala facilities with the source of each one." |
| 2:05 | Type `I have chest pain.` and tap **Send**. | "This is the line we never let a model decide. Urgent words show the fixed 112 message before anything else. Sva never pretends help is coming." |
| 2:20 | Tap **Back** under the 112 message, then **Switch to app**, then **Nearby care** on Today. | "Everything you saw works with the voice off and the AI off. That is the point." |

Stop at 2:30. If there is time, answer questions or run the Malayalam version.

## The same run in Malayalam

Same taps, Malayalam labels. Pick **മലയാളം** on the welcome screen.

| Step | Tap or type |
| --- | --- |
| Welcome | **മലയാളം**, then **തുടങ്ങാം**, then **സാമ്പിൾ ഡാറ്റയോടെ നോക്കുക**, then **ഞാൻ ടൈപ്പ് ചെയ്യാം** |
| Ask Ayu | **Ayu-വിനോട് സംസാരിക്കുക**, then the text box (its label is still English: "Type instead", "Or type your question", "Send"). Type `ഞാൻ ഇന്ന് മരുന്ന് കഴിച്ചോ?` |
| Leave Ayu | **ആപ്പിലേക്ക് മടങ്ങുക** |
| Report a dose | **റിപ്പോർട്ട്**, **ഞാൻ കഴിച്ചു**, **അടുത്തത്**, **റിപ്പോർട്ട് സേവ് ചെയ്യുക** |
| Typed visit | On a laptop, **കൺസൾട്ടേഷൻ റെക്കോർഡ് ചെയ്യുക** in the sidebar; on a phone, add `/consultation/` to the address. Then **ടൈപ്പ് ചെയ്യുക, അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക**, paste `Metformin 500 mg, ഒരു tablet ദിവസവും രാവിലെ ഭക്ഷണത്തിന് ശേഷം തുടരുക.`, then **ട്രാൻസ്ക്രിപ്റ്റ് ചേർക്കുക** |
| Mark the doctor | **ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കുക**, **ട്രാൻസ്ക്രിപ്റ്റ് എഡിറ്റ് ചെയ്യുക**, paragraph 1 speaker **ഡോക്ടർ**, **പതിപ്പ് 2 ആയി സേവ് ചെയ്യുക** |
| Verify | **ഈ സന്ദർശനം പരിശോധിക്കുക**, **തുടങ്ങുക**, **അടുത്തത്**, tick every field, **എഴുതിയ കുറിപ്പടിയുമായി ഒത്തുനോക്കി**, **അടുത്തത്**, **Meera-ന്റെ പരിചരണ പദ്ധതിയിൽ ചേർക്കുക**, **പൂർത്തിയാക്കുക** |
| Hospital | In Ayu, type `കോട്ടയത്തെ ആശുപത്രി കാണിക്കൂ` |
| Urgent | Type `എനിക്ക് നെഞ്ചുവേദനയുണ്ട്, ശ്വാസം കിട്ടുന്നില്ല.` The 112 message shows in Malayalam with **112-ൽ വിളിക്കുക**. Then **തിരികെ** and **ആപ്പിലേക്ക് മടങ്ങുക** |
| Nearby care | **സമീപത്തെ ചികിത്സാ കേന്ദ്രങ്ങൾ** on Today |

## Typed fallback for every voice step

| Voice step | If voice fails, type this |
| --- | --- |
| "What medicines do I take today?" | Tap **Type instead**, type the same words, tap **Send**. Also works: `What are my medicines?` (Malayalam: `എന്റെ മരുന്നുകൾ ഏതൊക്കെയാണ്?`) |
| "Did I take my medicines today?" | Type it. Malayalam: `ഞാൻ ഇന്ന് മരുന്ന് കഴിച്ചോ?` |
| "Find a hospital in Kottayam." | Type it. Malayalam: `കോട്ടയത്തെ ആശുപത്രി കാണിക്കൂ` |
| "I have chest pain." | Type it. Malayalam: `എനിക്ക് നെഞ്ചുവേദനയുണ്ട്, ശ്വാസം കിട്ടുന്നില്ല.` |
| Recording the doctor | **Type or use a demo** on Consultation, paste the doctor's line. |

These phrases are answered by rules on the phone. Open questions such as "What can you do?" go to the outside AI service and need consent; on the early-access host that route can answer "Ayu cannot answer that right now. Please try again." Do not ask open questions during the timed demo.

If the network in the hall is weak, open **Settings**, then **Processing**, and choose **On this device only** before you start. Every step above still works; the visit is then read by rules on the phone.

## Short answers for mentors and judges

**Which parts did you build?**
Everything in this repository: the web app (also packaged as the Android app), Ayu's on-phone rules that answer first, the path from a doctor's words to proposals with their evidence and field-by-field verification, dose reports and reminders, the fixed urgent message, the Kerala nearby-care list, the care-circle sharing server, and the self-hosted speech service. We use open speech and matching models (Whisper, IndicConformer, E5); an outside AI service is optional and only runs after the patient agrees.

**What happens if voice or AI fails?**
Nothing important stops. Every voice step has a typed path, the common questions and the urgent check are answered on the phone with no network, and the care plan only changes when the patient ticks each field, so a wrong transcript or a wrong model answer cannot reach her plan. If the outside AI is down, Ayu says it cannot answer and the rest of the app works.

**Who is the user?**
An older patient in Kerala, like the fictional Ammachi, 72, in Kottayam: Malayalam first, diabetes and blood pressure, not comfortable typing, sharing a phone with family. And her son, who helps from another city and wants to know she took her medicines without reading her records.

## If something goes wrong on stage

- **Welcome screen does not appear:** the browser has old data. Open a new guest window.
- **Ayu shows a microphone screen and no text box:** tap **Type instead**.
- **Ayu says it cannot answer:** you asked an open question. Use one of the phrases above.
- **The visit shows no medicine to review:** check that paragraph 1 is set to **Doctor** and that you saved the revision.
- **Anything else:** say "this is why every step has a typed path", go back to Today and continue with the next step.
