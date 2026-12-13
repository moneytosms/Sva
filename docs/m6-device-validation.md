# Connected journeys on real phones (M6-AYU-45a, #403)

**Protocol, not results.** The human run is [#404](https://github.com/moneytosms/Sva/issues/404) (M6-AYU-45h). Copy this file to `docs/m6-device-validation-results-YYYY-MM-DD.md` for that run. Use the [roadmap](../ROADMAP.md), [validation record](validation.md) and [release gate](release-gate.md) alongside it. Passing these checks does not replace offline speech, clinical review, signing or provider approval.

## Run sheet

- Date/time with zone: ___ · release commit and artifact digest: ___ · deployed API revision: ___ · QA role: ___
- Copy supported rows from [the device matrix](../fixtures/m6/devices.json) after M6-AYU-02h (#273) freezes it. Replace placeholders with actual hardware; record deviations as gaps. Do not count a simulator, PWA or debug build as a signed native install.
- Repeat the tables per device, locale (en-IN, ml-IN, hi-IN) and applicable variant. Duplicate a numbered row for **each** action, fault, category, permission state or provider variant; suffix its ID, e.g. 29-lab-offline. Do not average results. Mark unavailable or inapplicable checks **Not run**, with reason. Use **Live** for actual hardware and the real integration; **Simulated** for stubs, fault injection or fixture responses, even on a phone. Separate simulated and live attempts.
- In each Evidence cell record the observation, safe evidence reference and bug link for a failure. File one bug per failure, cross-link the relevant QA tickets below, then record a separate retest. A simulated pass cannot satisfy a live gate.

| Device ID and role | Physical model / RAM | OS / WebView or browser | Build / commit / signing | Locale / zone | Network / permission state |
| --- | --- | --- | --- | --- | --- |
| Android minimum | | | | | |
| Android typical | | | | | |
| iPhone minimum | | | | | |
| iPhone typical | | | | | |
| Android installed web app | | | | | |
| iPhone Home Screen web app | | | | | |
| Second device (caregiver) | | | | | |

Use only isolated test accounts, synthetic profiles **Test Patient A** and **Test Patient B**, fictional plans with distinguishable names and a test caregiver. Seed two due occurrences for A, one for B; note counts before each attempt. Reset test state between variants. Use a test bot, private test group, staged audio and an authorised test deployment. Never contact real recipients, dial emergency services, spend unapproved quota or modify production policy. For fault cases, have the test operator choose one synthetic response on the same processing boundary as the real client. When this is unavailable, record Not run, not a mock success.

## Egress inspection

Start before every journey, including cold start. Use a dedicated test computer and device.

- **Android:** enable USB debugging on the test device, authorise the cable connection, open [Chrome remote debugging](https://developer.chrome.com/docs/devtools/remote-debugging/webviews) at `chrome://inspect/#devices`, and inspect Sva's debuggable WebView or the installed web app.
- **iPhone:** enable Web Inspector under Safari's Advanced settings, connect and trust the test Mac, enable Safari developer features, then select Develop → test iPhone → Sva's inspectable web view or Home Screen page ([Web Inspector](https://webkit.org/web-inspector/enabling-web-inspector/)).
- Clear Network, enable Preserve Log, and inspect **all** request types, including failed attempts, preflights, redirects and destination URLs. Compare host, path, method, query, headers, body field names and timing with the preview. Repeat after reconnect. Inspect only in memory. For a launch before attachment, native traffic or onward server calls, correlate a test-network capture and authorised redacted recipient counters; WebView inspection alone cannot prove zero egress. If the signed build is not inspectable, use a matching inspectable test build separately and record the signed-build visibility gap. Do not weaken a shipping build.
- **Forbidden:** health text, profile IDs or precise user location in place queries, map links, unrelated traffic, logs or public surfaces. Never transmit full records or provider credentials to the client. A consented processing request may contain only its disclosed input to the approved recipient; no extra identifiers, unrelated history or precise location. Verify named server-side destinations separately. In device-only mode require **zero attempted outbound requests**, even on restart or reconnection.
- Record only counts, host aliases, path templates, status and field names. No raw HAR, audio, payloads, tokens, coordinates, account identifiers, or unredacted screenshots in evidence. Clear captures, revoke debugging trust and restore test settings afterwards.

| Step / run suffix | Allowed recipient and fields | Observed host alias / method / path template / field names / status | Attempt count, including retries | Gaps / bug |
| --- | --- | --- | --- | --- |
| | | | | |

## Consent and admin changes

| Step | Key | Action | Expected observation | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | M6-AYU-45h / M5-10 (#266) | On each native app, opt into Sva server intent, clear preflight cache and submit a synthetic typed question to the deployed HTTPS API. | OPTIONS returns 204 with the exact requesting origin (Android `https://localhost`, iOS `capacitor://localhost`), no wildcard or credential grant. The POST succeeds and its answer renders. | Not run | | |
| 02 | M6-AYU-27d | Choose device-only, terminate, relaunch online, ask locally, open sharing and Places, then go offline and reconnect. | No calls or queued transfers. Local controls remain usable; connected actions explain the boundary. | Not run | | |
| 03 | M6-AYU-27d / M6-AYU-27e | One at a time select short speech, spoken replies, intent, visit transcription, extraction, OCR and live Places. Decline first, then permit just that feature and repeat. | Before transfer see processor chain, input, purpose, policy, cost and local option. Decline sends nothing. Only the chosen feature sends disclosed fields once; actual route is labelled during use and on result. | Not run | | |
| 04 | M6-AYU-28j | Open provider management as an ordinary account; then as a test admin create a disabled test route, probe with synthetic data, enable, rotate its credential reference, disable and roll back. | Ordinary account cannot read or mutate admin settings. Each authorised change is audited without secrets or health data. No secret read-back or health-record access; disabled routes cannot process requests. | Not run | | |
| 05 | M6-AYU-29a / M6-AYU-30c | After approval change model, upstream or route version on the test deployment. Retry the old selection, then review the new route. | Stale selection fails before transfer. Updated recipient and model are visible and require fresh approval; no automatic substitution. | Not run | | |
| 06 | M6-AYU-27d | Hold a request, revoke consent, release the reply, disconnect, reconnect and retry. | No late display, playback, record change, replay or new transfer without fresh approval. | Not run | | |

## Faulty providers

Repeat 07–10 per supported feature and configured route: Sva server, OpenRouter (M6-AYU-32), Groq (M6-AYU-33a / M6-AYU-33b), Gemini (M6-AYU-34 / M6-AYU-35), Sarvam (M6-AYU-36 / M6-AYU-37a). Record actual recipient counts before and after each fault. **All faults:** require a safe explanation and an explicit retry or local option, with no silent rerouting, secret in errors, or automatic activation.

| Step | Key | Action | Expected observation | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 07 | M6-AYU-30b / M6-AYU-31a | Return malformed schema, invented values, missing attribution or a wrong-language answer. Check screen and audio separately. | No unsupported answer, instruction, citation or write is accepted. Manual review is still reachable. | Not run | | |
| 08 | M6-AYU-33b / M6-AYU-35 | Return empty audio or break the stream partway through. | No false playback or completed transcript claim. Text or manual input remains available; partial content is not treated as complete. | Not run | | |
| 09 | M6-AYU-30c / M6-AYU-31b | Simulate timeout, unavailable service and quota refusal separately. Restore service and explicitly retry once. | No hidden provider switch or retry storm. The requested retry uses only the still-approved route. | Not run | | |
| 10 | M6-AYU-37b | Deliver a delayed batch callback twice, then repeat after cancelling the import. | At most one reviewable result for an active job, none for a cancelled one; no duplicate or automatic plan update. | Not run | | |

## Reminders and sharing

| Step | Key | Action | Expected observation | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | M6-AYU-21b | Ask to delay an ambiguous reminder. Select one dose and duration, inspect the read-back, then cancel. | Clarification precedes an explicit choice. Original medical timing and new reminder time are distinct; nothing changes on cancel. | Not run | | |
| 12 | M6-AYU-21b | With notifications permitted save a valid snooze twice rapidly, repeat the request, lock the phone and wait for the new time. | Only one snooze and one generic notification; no original-time duplicate, dose report or prescription change. Reopening shows the same saved state. | Not run | | |
| 13 | M6-AYU-21a | Near local midnight try an interval crossing into tomorrow; repeat when no choice fits. | Only same-day choices are available; if none fit, explanation and no save. No silent date rollover. | Not run | | |
| 14 | M6-AYU-21b | Deny notifications, save an allowed snooze and reopen at the due time. | In-app reminder is visible; notification unavailability is explicit, no delivery claim or repeated permission prompt. | Not run | | |
| 15 | M6-AYU-22b | Say a dose was taken or skipped. Try an ambiguous match and no match. Cancel, then explicitly confirm one outcome twice. Repeat with a synthetic reading and symptom note. | No guessed occurrence or default outcome. One self-report per confirmation, no duplicate dose report, interpretation or plan edit. Reading value, unit and symptom words survive reopening. | Not run | | |
| 16 | M6-AYU-23b | Share only permitted summary fields to the test caregiver. Ask about a fresh, absent and deliberately stale summary on the second device. | Correct identity, age, stale or missing notice and scoped Taken / Skipped / Not reported counts only. No inference or hidden fields. | Not run | | |
| 17 | M6-AYU-23b | Preview a check-in, choose a channel, revoke the link on the owner phone, then try Send and refresh. | Recipient and text are previewed first. Recheck blocks the revoked handoff, shows loss of access and no longer exposes the summary. | Not run | | |
| 18 | M6-AYU-45h | Prepare A's snooze, report, check-in and delayed provider reply separately. Switch to B before confirming or receiving; then repeat after signing out and switching accounts. | No A data in B's view, audio, notifications or links. Old actions are refused, late replies ignored and both profiles' original counts unchanged. | Not run | | |

## Telegram and widgets

| Step | Key | Action | Expected observation | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 19 | M6-AYU-24b | Link a private test chat. Ask a guide question as text and as a staged voice note. Request a reminder change via the bot. | Telegram disclosure precedes use. Guide answer cites its source, voice input is not outbound voice consent, and protected changes require an in-app profile check and confirmation. No health details in links. | Not run | | |
| 20 | M6-AYU-24a | Send the approved synthetic urgent fixture in a private chat alongside an ordinary question. Stop before any call or alert. | Fixed 112 message is first, even with processors unavailable. No automatic dispatch or promise of help. | Not run | | |
| 21 | M6-AYU-38a / M6-AYU-38b | Try `/voice on` before and after disclosure confirmation, then `/voice off`; repeat with synthesis unavailable. | Text by default. Approved voice has matching caption via Sva server only. Off or synthesis failure returns text only. | Not run | | |
| 22 | M6-AYU-24b | Send a protected question in an isolated group and an unlinked chat; replay a test update through the staging harness. | No protected reply or record access in either chat. Replay produces no second response or action. | Not run | | |
| 23 | M6-AYU-38b | Hold a voice or text reply, unlink the account, release it, and try a previously issued handoff. | Neither late audio nor text reaches the chat. Stale handoff cannot reveal data or mutate records. | Not run | | |
| 24 | M6-AYU-25h | Add the Android widget. Try Talk, Record and SOS from cold, warm and locked states. Deny mic access for Talk and Record. | Generic labels only. Unlock protects private content. Correct destination opens once; no automatic capture, alert, sharing or dose write. Denial leaves a manual path. | Not run | | |
| 25 | M6-AYU-26h | On the signed iPhone build long-press the app icon and repeat 24 for every quick action. Separately try WidgetKit if provisioned and launch the Home Screen web app. | Correct safe destinations and locked-state behaviour as in 24. Record WidgetKit signing outcome or limitation and verified fallback separately. Web app launch is not a native widget pass. | Not run | | |

## Places

Run 26–32 **and** repeat 33–36 for each category on both platforms in each locale. If a category has no permitted connector, use its official handoff and mark the depth honestly. A link is not a live Places result.

| Step | Key | Action | Expected observation | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 26 | M6-AYU-39e | Search district hospitals by district, then inspect one listing offline. | Source and date, address, published contact and directions where available. No inferred emergency department or 24-hour availability. | Not run | | |
| 27 | M6-AYU-41a | Search Jan Aushadhi, then open the official PMBI locator. | Official locator opens; unverified names or empty coverage do not imply verified Kendras, prices or stock. | Not run | | |
| 28 | M6-AYU-41a | Search 24-hour pharmacies with and without sourced hours. | Attributed hours or explicit unknown; call-ahead advice, no stock promise. | Not run | | |
| 29 | M6-AYU-42a | Open a blood centre, eRaktKosh and Kerala transfusion services. | Correct official destinations, not a claim of current supply. No donor details sent. | Not run | | |
| 30 | M6-AYU-42b | Open a diagnostic lab and NABL search. Compare absent, expired and valid scope evidence. | Correct official handoff. Validity and scope are distinguished; no unsupported test availability or accreditation claim. | Not run | | |
| 31 | M6-AYU-43b | Search public toilets and open a dated observation, stale report and ratings-only listing. | Only attributed fresh evidence supports a dated report; otherwise cleanliness unknown. No inference from ratings. | Not run | | |
| 32 | M6-AYU-43a | Compare accessibility on listings with mixed or missing evidence. | Entrance, parking, seating and accessible toilet independently show yes, no or unknown, with sources where known. Call-ahead option when uncertain and contact exists. | Not run | | |
| 33 | M6-AYU-40b | Start with denied GPS, type a district or locality, then separately allow coarse location on demand for permitted live search. Inspect egress. | Manual path works without GPS. Only necessary category and coarse location fields leave; attributed live results differ from bundled or official links. No precise origin, history or background tracking. | Not run | | |
| 34 | M6-AYU-39e | Compare similarly named places in different districts, missing attributes and conflicting or stale sources. | Distinct matches remain selectable. Unknown and stale claims remain visible, not merged or asserted as current. | Not run | | |
| 35 | M6-AYU-40b | Repeat offline, then with billing denied by a test response. | Bundled coverage or an honest empty state; external actions labelled unavailable or requiring connectivity. No billing workaround or invented coverage. | Not run | | |
| 36 | M6-AYU-40h | Select one specific result. Preview, cancel and retry directions with Maps present and absent. Check destination in the app and browser against the selected address. | No launch on cancellation. Approved handoff reaches that match, not another namesake. Browser fallback works without Maps. No health text, profile ID or precise user origin in URL. | Not run | | |

## Traceability and handoff

| #270 release scenario | Steps | Existing QA extended |
| --- | --- | --- |
| Consent and admin changes | 01–06, 18 | #225 native API, #226 iPhone persistence, #227 connected voice and OCR, #228 device record |
| Faulty providers | 07–10, 18 | #227 provider behaviour, #228 integration evidence |
| Reminders and sharing | 11–18 | #224 caregiver access and notifications, #225 Android reminders, #226 web app relaunch, #228 cross-device isolation |
| Telegram and widgets | 19–25 | #224 linked access, #225 Android, #226 iPhone Home Screen, #227 voice, #228 signed-device record |
| Places | 26–36 | #225 native handoffs, #226 iPhone browser fallback, #228 cross-device checks |

**Run summary:** Pass ___ / Fail ___ / Not run ___; Live ___ / Simulated ___; egress visibility gaps ___; linked bugs and retests ___; outstanding permissions, signing or device coverage ___. Keep unverified checks open. Remove test links and synthetic data after the run.
