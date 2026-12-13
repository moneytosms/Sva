# ADR 0018: Offline speech runtime and shipping decision

Status: **Proposed, provisional no-go pending M6-AYU-08h device runs and the M6-AYU-02h threshold freeze**  
Date: 2026-12-13

## Decision

Ship no new on-device speech engine, bundled weights, or downloadable model pack yet. Keep existing licensed fixed phrases and typed/manual paths. Device-only must stay on device; this decision does not approve an automatic server or cloud fallback. The empty [pin manifest](0018-speech-pins.json) is intentional and must not be treated as a usable pack by downstream installers.

## Desktop comparison

Source: [#288 candidate inventory and desktop benchmark](../research/offline-speech-runtime.md) and the [draft thresholds](../../fixtures/m6/thresholds.json). These recordings were short and synthetic. Desktop medians and counts are not target-phone evidence or a claim against a native-reviewed held-out corpus. `—` means not measured, never zero.

| STT candidate | English WER (≤0.150) | Malayalam CER (≤0.200) | Hindi CER (≤0.200) | Largest group median RTF (desktop) | Decision |
|---|---:|---:|---:|---:|---|
| indicconformer-ml-int8 | 1.000 | 0.516 | 0.938 | 0.112 | No-go |
| indicconformer-hi-int8 | 1.000 | 0.980 | 0.245 | 0.115 | No-go |
| shruti-ml | 0.766 | 0.417 | 1.171 | 0.120 | No-go |
| shruti-hi | 0.873 | 0.991 | 0.679 | 0.091 | No-go |
| whisper-tiny.en-int8 | 0.388 | 1.145 | 1.192 | 0.076 | No-go |
| whisper-base.en-int8 | 0.211 | 0.994 | 0.976 | 0.136 | No-go |
| whisper-tiny-int8 | 0.384 | 0.931 | 1.092 | 0.086 | No-go |
| whisper-base-int8 | 0.271 | 0.928 | 0.916 | 0.171 | No-go |
| moonshine-tiny-en-int8 | 0.321 | 1.363 | 0.950 | 0.024 | No-go |
| moonshine-base-en-int8 | 0.199 | 1.011 | 0.964 | 0.042 | No-go |
| moonshine-v2-tiny-en | 0.545 | 2.185 | 1.240 | 0.018 | No-go |
| moonshine-v2-base-en | 0.333 | 1.150 | 1.026 | 0.028 | No-go |

The lowest recorded error in each locale still exceeds its draft limit: English WER **0.199**, Malayalam CER **0.417**, Hindi CER **0.245**. Desktop RTF cannot certify the target-device 0.50 limit. No candidate established code-switched token accuracy, medication/spans accuracy, speaker attribution, dropped-turn count, citation drift or audio clipping under the defined journey. The measurement does not justify clearing any of those thresholds.

| TTS candidate | Desktop median RTF | Desktop peak RSS MiB | First audio p95 / intelligibility | Bundling clearance |
|---|---:|---:|---|---|
| piper-ml_IN-arjun | 0.064 | 263.3 | Not measured | Not cleared |
| piper-ml_IN-arjun-int8 | 0.270 | 209.8 | Not measured | Not cleared |
| piper-ml_IN-meera | 0.052 | 232.6 | Not measured | Not cleared |
| piper-ml_IN-meera-int8 | 0.144 | 182.6 | Not measured | Not cleared |
| piper-hi_IN-pratham | 0.041 | 211.0 | Not measured | Not cleared |
| piper-hi_IN-pratham-int8 | 0.162 | 169.6 | Not measured | Not cleared |
| piper-hi_IN-priyamvada | 0.050 | 240.6 | Not measured | Not cleared |
| piper-hi_IN-priyamvada-int8 | 0.125 | 198.3 | Not measured | Not cleared |
| piper-hi_IN-rohan | 0.047 | 236.7 | Not measured | Not cleared |
| piper-hi_IN-rohan-int8 | 0.142 | 201.6 | Not measured | Not cleared |
| piper-en_GB-alba | 0.045 | 208.4 | Not measured | Not cleared |
| piper-en_GB-alba-int8 | 0.138 | 166.6 | Not measured | Not cleared |
| piper-en_US-ljspeech | 0.037 | 235.9 | Not measured | Not cleared |
| piper-en_US-ljspeech-int8 | 0.113 | 193.6 | Not measured | Not cleared |
| kokoro-en | 0.368 | 554.2 | Not measured | Not cleared |
| kokoro-en-int8 | 0.722 | 374.9 | Not measured | Not cleared |
| kokoro-hi | 0.373 | 561.1 | Not measured | Not cleared |
| kokoro-hi-int8 | 0.766 | 359.7 | Not measured | Not cleared |

RTF and load time do not measure time to first audio. The desktop run provided no p95 warm first-audio latency (draft ≤1,500 ms) and no native intelligibility scores (draft ≥4/5). Piper weight redistribution has not been confirmed; the tested Kokoro archives include separately licensed phonemisation data. The engine licence is not a voice-weight licence. See the per-candidate licence links and exact download sizes in the benchmark.

## Device and distribution gates

| Locale | Android STT/TTS | iOS STT/TTS | Browser STT/TTS | Blocker |
|---|---|---|---|---|
| en-IN | Untested / untested | Untested / untested | Untested / untested | English STT WER; TTS intelligibility, first audio and redistribution |
| ml-IN | Untested / untested | Untested / untested | Untested / untested | Malayalam STT CER; TTS intelligibility, first audio and redistribution |
| hi-IN | Untested / untested | Untested / untested | Untested / untested | Hindi STT CER; TTS intelligibility, first audio and redistribution |

The phone and browser runs must measure the remaining resource and interaction criteria independently: 60-minute capture, RTF, peak memory, model and pack bytes, p95 end-to-end latency, battery, crashes, and interruption/recovery. Do not infer them from desktop fixture results or sum duplicated archives. Current shipping increment is **zero model bytes** on Android, iOS and web. There is no chosen file, engine version or distribution-ready hash; no pins were invented or copied.

When the gate is reopened, use pinned, locally hashed assets with verified redistribution terms: Android assets, an iOS bundle, and resumable first-party web packs, within the draft 250 MB budgets. Require target device results and a recorded review before selecting any assets or enabling an on-device route. If no route qualifies, retain no-go and preserve typed/manual paths. This does not start the follow-on implementation work.
