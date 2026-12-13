# Malayalam and Hindi catalog review

Record of the fluent-reader review of the message catalogs (SPEC F-I18N-2, ADR 0012, DESIGN.md 8.2). This is a language review by a fluent reader. It is not a clinical validation and does not check how the app handles data.

## Summary

| Field | Value |
| --- | --- |
| Date | 2026-12-12 |
| Reviewer | @nidheerakesh (fluent Malayalam and Hindi reader) |
| Languages | Malayalam (`ml`), Hindi (`hi`) |
| Catalogs | 49, every catalog under `apps/web/lib/i18n/messages/` on this date |
| Entries per language | 2,568 keys (2,586 rows counting plural forms) |
| Reviewed | 2,568 of 2,568 in each language (`reviewed: true`) |
| Left unreviewed | 0 |

Method: every entry was exported to a review sheet (key, English, draft) in the DESIGN.md 8.2 priority order (consultation consent and recording, receipt, Ayu answers, Today and the urgent message, shell, settings, privacy and delete, then the rest). The reviewer read each draft against its English source. An automated structural pass over the same sheet (empty cells, duplicates, placeholders, plural pairs, repeated-term variants) was used as an aid; it does not replace the reading.

The 38 `ayu.readback.*` entries per language approved on 2026-11-30 kept their wording.

## Entries read in full

These groups were flagged `careful` in the sheet (354 rows) and read in full in both languages, not skimmed:

- Recording consent and recording status (`consultation.consent.*`, `consultation.record.*`).
- "Nothing was changed" refusals and Ayu answers (`ayu.*`, `ayuAnswer.*`, `ayuPanel.*`).
- "Not verified" versus "verified", and medication review (`receipt.*`, `docProposals.*`).
- Delete, erase and export warnings (`settings.*`, `dataControls.*`, `documents.*`).
- "Not encrypted" and processing place: on this device, on the Sva server, external service (`consultation.*`, `cloudSpeech.*`, `ocrExternal.*`, `telegram.*`, `settings.*`).
- The urgent message, 112 and 108, SOS and the emergency card (`today.*`, `sos.*`, `visit.*`).
- Sharing and care circle scopes (`sharing.*`, `circle.*`, `circleView.*`).

## Corrections made in this review

- `today.since.readings` and `today.since.symptoms`, `one` form, both languages: the draft had a literal `1` where English has `{count}`. Hindi plural rules select `one` for 0 as well, so a count of 0 would have shown "1". Restored `{count}`.
- Repeated labels unified to one term per language (exact-label entries only; see the glossary).

## Terms decided

| English | Malayalam | Hindi |
| --- | --- | --- |
| Follow-up | തുടർപരിശോധന | फ़ॉलो-अप |
| Medicines | മരുന്നുകൾ | दवाएँ |
| Try again | വീണ്ടും ശ്രമിക്കുക | फिर कोशिश करें |
| Snooze | സ്നൂസ് | स्नूज़ |
| Save | സേവ് ചെയ്യുക | सहेजें |
| Not reported | റിപ്പോർട്ട് ചെയ്തിട്ടില്ല | रिपोर्ट नहीं की गई |
| Strength (of a medicine) | വീര്യം | स्ट्रेंथ |
| Frequency | എത്ര തവണ | कितनी बार |
| Dose | ഡോസ് | खुराक |
| Prescription | കുറിപ്പടി | पर्चा |
| Consultation | കൺസൾട്ടേഷൻ | परामर्श |
| Cancel | റദ്ദാക്കുക | रद्द करें |
| Delete | ഇല്ലാതാക്കുക | हटाएं |

Strength and Frequency keep the wording approved for the spoken readback on 2026-11-30 (plain words over technical ones). The terms were applied to entries whose whole text is the label; longer sentences that contain the word kept the reviewed wording.

Punctuation: Hindi uses the danda `।` as the sentence stop in most catalogs; `telegram`, `notifications` and some newer catalogs use `.`. Malayalam uses `.`. Chillu letter style (older or newer form) has not been unified across catalogs.

## Pending

- Catalogs added after 2026-12-12 ship `reviewed: false` and need their own review pass.

## 360 px walk (2026-12-12)

Production build served locally, Chromium at 360 x 780, synthetic demo profile, screen language switched to Malayalam and then Hindi without a reload. Screens: Today, Medicines, Consultation, Settings, Your data, Emergency card, Summary, Ayu panel. Malayalam and Devanagari glyphs render correctly on every screen.

Problems found (not fixable in the catalogs alone; reported on the issue):

- Meal timing is composed as `{meal} के बाद` / `{meal}ന് ശേഷം` from the standalone meal word, so Hindi reads "रात का खाना के बाद" (should be "रात के खाने के बाद") and Malayalam "പ്രഭാതഭക്ഷണംന് ശേഷം" (should be "പ്രഭാതഭക്ഷണത്തിന് ശേഷം"). Needs one key per meal and timing.
- Malayalam Today: the dose status badge "എടുത്തതായി റിപ്പോർട്ട്" truncates the medicine name ("Amlodip").
- Malayalam bottom navigation: "സന്ദർശനങ്ങൾ" and "രേഖകൾ" run together.

- Ayu scope deny list, ml and hi phrases (`apps/web/lib/ayu/scope.ts`): pending native review (#278).

## Pending review after 2026-12-12

- `today.mealTiming.*` (12 keys per language, #441) replace the composed meal timing; ml and hi drafts ship `reviewed: false`.
- `circle.error.alreadyLinked` (#259); ml and hi drafts ship `reviewed: false`.
