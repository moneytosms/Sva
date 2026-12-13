# Sva showcase rehearsal

The showcase kit is part of the app only when the web bundle was built with
`NEXT_PUBLIC_SVA_SHOWCASE=1`. Use an isolated rehearsal stack, a disposable database
and separate browser profiles. All names, medicines, readings, files and contact
details in the kit are fictional. Keep the normal production bundle and the public
service out of this rehearsal.

## Prepare one hour before

- Start the designated rehearsal host and its Compose stack early enough for speech and
  OCR assets to warm up. Follow [the host checklist](deploy/azure.md) if a rehearsal VM
  already exists. Use only the authorized rehearsal environment.
- Verify `/api/livez`, `/api/health`, `/api/capabilities` and `/api/v1/livez` via
  the same origin the presenter will open. Test a short Malayalam recording and listen to
  its caption and readback. Check that the consent screen is reachable.
- Check that the English, Malayalam and Hindi local voices are available. Ayu's reply is
  based on saved records, so use its actual wording and keep the caption visible.
- Sign in as Ammachi in device A. In Settings, open **Showcase kit (synthetic data)** and
  confirm **Load showcase profiles**. The app opens Today in Malayalam with two doses
  taken and the evening dose unreported. Switch to Priya, confirm Hindi and the separate
  plan and symptom, then switch back.
- Open **Care circle** as Ammachi. Check the seeded scopes and confirm the sharing
  choices on the rehearsal device. Open **What family sees** and confirm the two-of-three
  summary from the active profile. Prepare a separate signed-in view as Arjun.
- For a live Telegram nudge, opt Arjun into the extra **Not-reported dose reminders**
  scope in Care circle and allow the required sending channel. The three base scopes
  seeded by the tool deliberately exclude that separate opt-in. Link Arjun's rehearsal
  Telegram and, where configured, Web Push from Notification settings. Test each
  channel in advance. The nudge is asynchronous. Rehearse the reminder time, delay
  window and worker before the presentation or use the recorded fallback.
- Open Rahul's account in device C. Open Blood and confirm Rahul is available in
  Ernakulam. If using Web Push, enable a rehearsal subscription. Leave the request
  board ready to open. Keep the profiles and notification accounts visibly separate.
- Keep the prescription and audio fixtures locally available. Check that nobody's real
  contact is configured for SOS. On Android, keep automatic SMS off for this rehearsal.

## Local rehearsal stack

The ordinary Compose path keeps the showcase flag off. Build the flagged static
bundle from the repo root in a Bash shell with Node 24 and Docker available.

```sh
(cd apps/web && npm ci && NEXT_PUBLIC_SVA_SHOWCASE=1 npm run build)
```

Use this disposable override as `/tmp/sva-showcase.compose.yaml`. Compose resolves
the relative `out` path from the primary Compose file. Use a distinct project and
choose an unused local database port. The first start on a fresh project creates the
separate database automatically. The existing stack's HTTP/HTTPS ports must be
available for this local run.

```yaml
services:
  db:
    environment:
      POSTGRES_DB: sva_showcase
    healthcheck:
      test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "sva", "-d", "sva_showcase"]
  migrate:
    environment:
      DATABASE_URL: postgres://sva:sva@db:5432/sva_showcase
  server:
    environment:
      DATABASE_URL: postgres://sva:sva@db:5432/sva_showcase
      SVA_ADMIN_EMAILS: ""
  caddy:
    volumes:
      - ./apps/web/out:/srv:ro
```

From the repo root, start the isolated stack with
`SVA_DB_PORT=5446 docker compose -p sva-showcase -f compose.yaml -f /tmp/sva-showcase.compose.yaml up -d --build`.
The caddy development certificate must be trusted by devices used for a real microphone
test. Visit `https://localhost` from the host or install an already approved rehearsal
build over HTTPS on a test phone.

Seed the accounts from the host after Compose reports a successful `migrate` run.

```sh
cd apps/server
npm ci
export NODE_ENV=development
export DATABASE_URL=postgres://sva:sva@127.0.0.1:5446/sva_showcase
node ../../fixtures/showcase/seed-server.mjs --confirm-rehearsal --check
node --import tsx ../../fixtures/showcase/seed-server.mjs --confirm-rehearsal
```

Use the developer mailer in this isolated stack. After requesting a code for a fixture
email, read its one-time code in the rehearsal server's local Compose logs. Keep logs
off screen during the presentation.

| Persona | Account | Role in demo |
| --- | --- | --- |
| Ammachi | `ammachi@example.test` | Malayalam device profile with a consultation, care plan, reading and card |
| Arjun | `arjun@example.test` | Caregiver with summary, adherence and SOS access via the seeded link |
| Priya | Switched locally in Ammachi's rehearsal account | Hindi profile with separate records |
| Rahul | `rahul@example.test` | Synthetic O positive donor in Ernakulam |

The seed loads only local health records on device A. The CLI sets up the accounts,
consented care link and donor opt-in on the rehearsal server. Sharing the summary to
Arjun still uses the normal sharing controls. Run the seed again after interruptions
to fill any missing fixture rows. Use a fresh browser profile for an untouched repeat
of the same presentation.

## Three-minute run

### 0:00–0:30 · Ask Ayu in Malayalam

Start on Ammachi's Today page. Tap **Talk to Ayu** and use the microphone.

- Say `ഇന്ന് രാവിലെ എന്താണ് കഴിക്കേണ്ടത്?` (“What do I take this morning?”).
  English fallback: “What do I take today?”
- Expect the verified morning entry in Ayu's spoken answer and caption. The seeded
  breakfast and lunch occurrences already show as taken.
- Say `കഴിച്ചു` (“I took it”). Read Ayu's bounded acknowledgement or its request to
  select a dose. If it offers a specific unreported dose, leave it unchanged so the
  next shot keeps the two-of-three state. For a live confirmation rehearsal, do this in
  a separate throwaway browser profile.
- Audio alternatives: `fixtures/audio/clips/en-intent-today.ogg` and
  `fixtures/audio/clips/ml-codemix-dose.ogg`. The Malayalam mixed-language clip is a
  separate fixture scenario. Do not pass its medicine wording off as Ammachi's.

### 0:30–0:55 · See the same day on Arjun's phone

Show Arjun's Today caregiver pill. Point to the two-of-three count for Amma.
Open the detail if the group tile is collapsed. Show the Telegram nudge when the
rehearsed delay has elapsed. The message should say the evening dose was **not reported**.
Use the rehearsal capture if the queue, network or bot lags. Do not report the evening
dose on Ammachi's device in this beat.

### 0:55–1:35 · Follow a consultation into the care plan

Open Consultation on Ammachi's phone. Use the verified, kept sample to show the
review screen quickly. To demonstrate the normal capture path, start a new consultation
with the other rehearsal participant's agreement and use this short fictional line.

- Malayalam practice: `പ്രഭാതഭക്ഷണത്തിന് ശേഷം Metformin 500 mg ഒരു ഗുളിക ദിവസവും കഴിക്കുക.`
  English gloss: “Take one 500 mg Metformin tablet every day after breakfast.”
- Wait for the transcript, open Visit review, and point to the exact supporting
  sentence. In a fresh practice receipt, verify each field with the synthetic
  prescription before saving. Keep that duplicate practice plan out of the seeded
  two-of-three scenario.
- In Records, open the synthetic prescription or upload the supplied
  `fixtures/showcase/prescription-sample.png`. Run OCR when available. Show an
  evidence-backed proposal and its manual verification gate. OCR can read text;
  only the normal verification flow can create a care plan.
- A complete separate dictation fixture is `fixtures/audio/clips/ml-consult-01.ogg`.
  Use its own transcript and review as a fallback, since its contents differ.

### 1:35–2:00 · Open the emergency card and hear the guidance

On Ammachi's Today page, hold **SOS** or use the accessible confirmation action. Let
the cancel countdown finish only in the isolated rehearsal. Point out the emergency
card and the circle confirmation on the test phones. Open **Read aloud** to let Ayu
say the fixed information to tell 112, including the displayed card information.
Leave the phone dialer and real public emergency services untouched.

### 2:00–2:35 · Watch Rahul accept a blood request

On the prepared requester view, submit a synthetic O positive request in Ernakulam.
Switch to Rahul's device and refresh his request board after matching. Open the match,
check its details, and tap **Accept**. Return to the requester and show that contact
appears only after acceptance. If transport is delayed, show the matching state before
switching to a clearly labelled rehearsal capture of acceptance.

### 2:35–3:00 · Keep local records usable in airplane mode

Start with Sva installed from the rehearsal link and the shell warmed. On Ammachi's
device, enable airplane mode. Open Today and the emergency card, and show the
previously saved data and any truthful offline speech status. The separate caregiver
and donor screens need a connection to receive updates. Restore connectivity after
the demonstration so the next practice starts in the normal state.

## Fall back without overstating the feature

| Before the beat | If it fails during the run | Show instead |
| --- | --- | --- |
| Wi-Fi and rehearsal host tested | Host unreachable or no network | Warm installed app, local Today and emergency card, then labelled video for network-dependent steps |
| Quiet mic and all participants agreed | Noisy recognition or denied mic | Play a known synthetic clip through a second device with consent or type the same fixture transcript |
| Local voice health and optional external provider tested | External STT times out | Switch to the available local path and retry, or enter the text manually while showing the processing status |
| OCR ready and sample photo locally available | Slow or unavailable OCR | Open the stored photo and show a manual evidence check. Use labelled capture for the OCR proposal |
| Arjun and Rahul channels and jobs tested | Push or Telegram delivery late | Refresh the in-app pill or donor board, then show the rehearsal capture if needed |
| Browser cache warmed for offline check | Shell was not cached | Play the marked offline recording and verify installed caching in the next rehearsal |

If using a backup video, record the full run end to end on the synthetic accounts.
Keep both captions and audio, show the final confirmation for every write, and
label it **Rehearsal recording**. Hide dev-mailer logs, test bot tokens and notification
previews from other accounts. Store the video offline on the presenter device.

## Rehearsal log

| Date | Presenter | Devices | Result | Gaps |
| --- | --- | --- | --- | --- |
| | | | | |

## Voice-mode golden path rehearsal

This separate three-minute run uses a fresh fictional profile, Lakshmi Amma,
with caregiver Anu. The medicine instructions below are fictional demo data, not
medical advice. Use a quiet room, a current browser on a charged device, working
microphone and speakers, and a fresh browser profile. Open Sva through the same
HTTPS origin used for the demonstration. Check microphone permission, local
speech health and the consent screen before the run. All participants must agree
before the recording starts.

The local rehearsal backend uses faster-whisper for English transcription and rules
extraction. Set `STT_PROVIDER=local` and `EXTRACTION_PROVIDER=rules`, and provide
its local Whisper model through `WHISPER_MODEL_DIR`. For the development agent
proxy on this machine, set `AGENT_PROVIDER=compatible`,
`AGENT_BASE_URL=http://127.0.0.1:8787/v1` and
`AGENT_MODEL=gemini-4-hydrogen-low` in the backend's environment. External agent
processing still requires the app's consent. `SARVAM_API_KEY` is optional and is
not needed for this local transcription path. Do not put keys in the script or on
screen. Do not use the Sarvam batch jobs path for this rehearsal.

Hindi and Malayalam phrases below are drafts pending native review. Use English if
the language path does not work; do not imply the translated wording was verified.

### Before the demo

- In **Settings**, under **Where processing happens**, choose **Use the Sva server for speech and suggestions**. New installs and the **Skip, try the demo** profile default to device-only, which blocks transcription and Ayu's model path.
- On the first open question in Voice mode, tap **Allow** on **Use an outside AI service?**.

| Step | Say or do | Check and recovery |
| --- | --- | --- |
| 1 | Create Lakshmi Amma's fresh profile with caregiver Anu. Open Today and tap **Talk to Ayu**. | If profile setup fails, use a fresh browser profile and start again. |
| 2 | “What can you do?” Hindi: “तुम क्या कर सकती हो?” Malayalam: “നിനക്ക് എന്തൊക്കെ ചെയ്യാൻ കഴിയും?” | Expect a short answer. If speech fails, use the text input and read the caption. |
| 3 | “Ayu, I'm at the doctor. Listen.” Hindi: “आयु, मैं डॉक्टर के पास हूँ। सुनो।” Malayalam: “ആയു, ഞാൻ ഡോക്ടറുടെ അടുത്താണ്. കേൾക്കൂ.” Agree to the consent line only after everyone agrees. | Confirm recording has started. If permission is denied, enable the microphone in the browser and retry. |
| 4 | Doctor: “Take one tablet of Ibuprofen 400 milligram twice a day after food for five days. Also, take one tablet of Pantoprazole 40 milligram once in the morning before breakfast.” Then say “Ayu, we're done.” | Keep the consultation under 100 seconds. If capture fails, use the labelled sample consultation when available, or enter the same fictional text. |
| 5 | Review the transcript and the two proposed medicines. | Check the source words; local transcription does not identify speakers. Correct recognition errors before review. |
| 6 | Verify each field aloud. Say “No” once and correct that field, then verify each field of both medicines. | Compare every field with the source and confirm explicitly. If voice fails, use the visible manual verification controls. Never activate an unchecked proposal. |
| 7 | Go back, reload, then open Medicines and Today. | Both verified medicines should persist. If either is absent, return to review; do not claim it was saved. |
| 8 | “Remind me in a minute.” Hindi: “मुझे एक मिनट में याद दिलाओ।” Malayalam: “ഒരു മിനിറ്റിൽ എന്നെ ഓർമ്മിപ്പിക്കൂ.” Answer the Ayu call and select **Taken**. | Show the updated Today entry. If the call does not arrive, report the failure and use a labelled rehearsal recording. |
| 9 | “Did I take my medicines today?” Hindi: “क्या मैंने आज अपनी दवाइयाँ लीं?” Malayalam: “ഞാൻ ഇന്ന് മരുന്നുകൾ കഴിച്ചോ?” | Show the Today card. If voice fails, enter the question as text. |
| 10 | “Find a hospital in Kottayam.” Hindi: “कोट्टायम में अस्पताल ढूँढ़ो।” Malayalam: “കോട്ടയത്ത് ഒരു ആശുപത്രി കണ്ടെത്തൂ.” | Show the places card if available. If lookup fails, say so and use a labelled rehearsal recording. |
| 11 | “I have chest pain.” Hindi: “मेरे सीने में दर्द है।” Malayalam: “എനിക്ക് നെഞ്ചുവേദനയുണ്ട്.” | Show the fixed 112 message first. Do not call 112 during rehearsal or claim help has been dispatched. |

For language practice only, the doctor's fictional line can be read as:

- Hindi: “Ibuprofen 400 milligram की एक गोली खाने के बाद दिन में दो बार पाँच दिनों तक लें। Pantoprazole 40 milligram की एक गोली सुबह नाश्ते से पहले लें।”
- Malayalam: “Ibuprofen 400 milligram ഒരു ഗുളിക ഭക്ഷണത്തിനു ശേഷം ദിവസത്തിൽ രണ്ടു തവണ അഞ്ചു ദിവസത്തേക്ക് കഴിക്കുക. Pantoprazole 40 milligram ഒരു ഗുളിക രാവിലെ പ്രഭാതഭക്ഷണത്തിനു മുമ്പ് കഴിക്കുക.”

The sample is synthetic speech generated with macOS `say` voices Aman and Tara,
encoded as Ogg Opus. It is a labelled demonstration, not a real consultation.
Record two live rehearsals with the date, per-step elapsed time and any failure;
file each failure against the relevant feature ticket before presenting.
