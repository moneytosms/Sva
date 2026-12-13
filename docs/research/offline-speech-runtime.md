# Offline speech runtime candidates

Checked 2026-12-13. Desktop benchmark: x86_64, 13th Gen Intel Core i7-13620H, Omarchy, Python 3.14, sherpa-onnx 1.13.8, CPU, two threads, one timing repeat. This is a desktop x86_64 result, not a phone result. The fixture clips are short synthetic speech. No quality threshold or candidate passes are claimed.

## Candidate inventory and licensing

Engine for all rows: sherpa-onnx 1.13.8, Apache-2.0 ([LICENSE](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE)). The project documents [Android](https://k2-fsa.github.io/sherpa/onnx/android/index.html), [iOS](https://k2-fsa.github.io/sherpa/onnx/ios/index.html) and [WebAssembly](https://k2-fsa.github.io/sherpa/onnx/wasm/index.html) runtime builds for STT, and Android, [iOS Swift TTS](https://github.com/k2-fsa/sherpa-onnx/blob/master/CHANGELOG.md) and [WebAssembly TTS](https://k2-fsa.github.io/sherpa/onnx/tts/wasm/index.html). The platform runtime exists for each row; model-by-model compatibility is unverified. Sizes show loaded downloaded files / extracted source-directory `du`. `Loaded files` excludes files not used by the benchmark; directory size includes archive extras.

| Candidate | Pinned source/version | Download bytes | Loaded files MiB / directory `du` MiB | Runtime | Engine licence | Weight licence | APK/IPA redistribution |
|---|---|---:|---:|---|---|---|---|
| sherpa-indicconformer-ml-int8 | [e3c79c0a3383](https://huggingface.co/OpenVoiceOS/ai4bharat-indicconformer-ml-onnx/tree/e3c79c0a33835432119fd27bf7d53a40138a6401) | 137,680,136 | 131.3 / 262.6 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([model card](https://huggingface.co/OpenVoiceOS/ai4bharat-indicconformer-ml-onnx/tree/e3c79c0a33835432119fd27bf7d53a40138a6401)) | Yes, with MIT notice |
| sherpa-indicconformer-hi-int8 | [8960b8611af5](https://huggingface.co/OpenVoiceOS/ai4bharat-indicconformer-hi-onnx/tree/8960b8611af5b8c375d442d52907360176410c8b) | 137,680,013 | 131.3 / 262.6 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([model card](https://huggingface.co/OpenVoiceOS/ai4bharat-indicconformer-hi-onnx/tree/8960b8611af5b8c375d442d52907360176410c8b)) | Yes, with MIT notice |
| sherpa-shruti-ml | [77a3b4cdb7e3](https://huggingface.co/udgamlabs/Shruti-ONNX/tree/77a3b4cdb7e3c80e7ba4dc814853c8474788df97) | 53,893,802 | 51.4 / 51.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([LICENSE](https://huggingface.co/udgamlabs/Shruti-ONNX/blob/77a3b4cdb7e3c80e7ba4dc814853c8474788df97/LICENSE)) | Yes, with Apache notice |
| sherpa-shruti-hi | [77a3b4cdb7e3](https://huggingface.co/udgamlabs/Shruti-ONNX/tree/77a3b4cdb7e3c80e7ba4dc814853c8474788df97) | 53,319,232 | 50.9 / 50.8 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([LICENSE](https://huggingface.co/udgamlabs/Shruti-ONNX/blob/77a3b4cdb7e3c80e7ba4dc814853c8474788df97/LICENSE)) | Yes, with Apache notice |
| sherpa-whisper-tiny.en-int8 | [`asr-models` / sherpa-onnx-whisper-tiny.en.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-tiny.en.tar.bz2) | 118,071,777 | 98.8 / 244.7 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([OpenAI Whisper LICENSE](https://github.com/openai/whisper/blob/main/LICENSE); sherpa export provenance not separately stated) | Yes, with MIT notice; export provenance review remains |
| sherpa-whisper-base.en-int8 | [`asr-models` / sherpa-onnx-whisper-base.en.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-base.en.tar.bz2) | 208,576,005 | 153.2 / 432.1 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([OpenAI Whisper LICENSE](https://github.com/openai/whisper/blob/main/LICENSE); sherpa export provenance not separately stated) | Yes, with MIT notice; export provenance review remains |
| sherpa-whisper-tiny-int8 | [`asr-models` / sherpa-onnx-whisper-tiny.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-tiny.tar.bz2) | 116,204,861 | 98.8 / 244.7 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([OpenAI Whisper LICENSE](https://github.com/openai/whisper/blob/main/LICENSE); sherpa export provenance not separately stated) | Yes, with MIT notice; export provenance review remains |
| sherpa-whisper-base-int8 | [`asr-models` / sherpa-onnx-whisper-base.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-base.tar.bz2) | 207,557,382 | 153.2 / 432.1 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([OpenAI Whisper LICENSE](https://github.com/openai/whisper/blob/main/LICENSE); sherpa export provenance not separately stated) | Yes, with MIT notice; export provenance review remains |
| sherpa-moonshine-tiny-en-int8 | [`asr-models` / sherpa-onnx-moonshine-tiny-en-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-moonshine-tiny-en-int8.tar.bz2) | 107,600,538 | 118.2 / 119.0 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([Moonshine model licence table](https://github.com/moonshine-ai/moonshine/blob/main/docs/license.md); English models) | Yes, with MIT notice |
| sherpa-moonshine-base-en-int8 | [`asr-models` / sherpa-onnx-moonshine-base-en-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-moonshine-base-en-int8.tar.bz2) | 250,807,309 | 273.6 / 274.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([Moonshine model licence table](https://github.com/moonshine-ai/moonshine/blob/main/docs/license.md); English models) | Yes, with MIT notice |
| sherpa-moonshine-v2-tiny-en | [`asr-models` / sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27.tar.bz2) | 29,858,559 | 42.2 / 42.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([Moonshine model licence table](https://github.com/moonshine-ai/moonshine/blob/main/docs/license.md); English models) | Yes, with MIT notice |
| sherpa-moonshine-v2-base-en | [`asr-models` / sherpa-onnx-moonshine-base-en-quantized-2026-02-27.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-moonshine-base-en-quantized-2026-02-27.tar.bz2) | 111,266,225 | 134.8 / 134.9 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | MIT ([Moonshine model licence table](https://github.com/moonshine-ai/moonshine/blob/main/docs/license.md); English models) | Yes, with MIT notice |
| sherpa-piper-ml_IN-arjun | [`tts-models` / vits-piper-ml_IN-arjun-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ml_IN-arjun-medium.tar.bz2) | 67,222,458 | 77.2 / 77.2 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-ml_IN-arjun-int8 | [`tts-models` / vits-piper-ml_IN-arjun-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ml_IN-arjun-medium-int8.tar.bz2) | 20,838,242 | 34.6 / 34.6 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-ml_IN-meera | [`tts-models` / vits-piper-ml_IN-meera-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ml_IN-meera-medium.tar.bz2) | 67,195,010 | 77.2 / 77.2 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-ml_IN-meera-int8 | [`tts-models` / vits-piper-ml_IN-meera-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ml_IN-meera-medium-int8.tar.bz2) | 21,112,290 | 34.6 / 34.7 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-pratham | [`tts-models` / vits-piper-hi_IN-pratham-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-pratham-medium.tar.bz2) | 67,238,438 | 77.4 / 77.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-pratham-int8 | [`tts-models` / vits-piper-hi_IN-pratham-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-pratham-medium-int8.tar.bz2) | 20,987,965 | 34.9 / 34.9 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-priyamvada | [`tts-models` / vits-piper-hi_IN-priyamvada-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-priyamvada-medium.tar.bz2) | 67,240,610 | 77.4 / 77.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-priyamvada-int8 | [`tts-models` / vits-piper-hi_IN-priyamvada-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-priyamvada-medium-int8.tar.bz2) | 21,097,319 | 34.9 / 34.9 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-rohan | [`tts-models` / vits-piper-hi_IN-rohan-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-rohan-medium.tar.bz2) | 67,221,139 | 77.2 / 77.2 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-hi_IN-rohan-int8 | [`tts-models` / vits-piper-hi_IN-rohan-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-rohan-medium-int8.tar.bz2) | 21,064,499 | 34.6 / 34.6 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-en_GB-alba | [`tts-models` / vits-piper-en_GB-alba-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_GB-alba-medium.tar.bz2) | 67,212,349 | 77.4 / 77.4 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-en_GB-alba-int8 | [`tts-models` / vits-piper-en_GB-alba-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_GB-alba-medium-int8.tar.bz2) | 21,104,326 | 35.0 / 35.0 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-en_US-ljspeech | [`tts-models` / vits-piper-en_US-ljspeech-medium.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-ljspeech-medium.tar.bz2) | 67,169,893 | 77.8 / 77.8 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-piper-en_US-ljspeech-int8 | [`tts-models` / vits-piper-en_US-ljspeech-medium-int8.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-ljspeech-medium-int8.tar.bz2) | 21,090,429 | 35.6 / 35.6 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Unclear: bundled model card identifies training dataset terms, not a weight licence | Unclear; do not bundle until weight and dataset rights are confirmed |
| sherpa-kokoro-en | [`tts-models` / kokoro-multi-lang-v1_0.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2) | 349,886,476 | 362.5 / 382.7 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([Kokoro-82M LICENSE](https://github.com/hexgrad/Kokoro-82M/blob/main/LICENSE)) | Unclear as shipped: archive includes GPL-3.0-or-later espeak-ng data; remove it and comply with notices before app bundling |
| sherpa-kokoro-en-int8 | [`tts-models` / kokoro-int8-multi-lang-v1_0.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2) | 132,353,410 | 160.9 / 181.1 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([Kokoro-82M LICENSE](https://github.com/hexgrad/Kokoro-82M/blob/main/LICENSE)) | Unclear as shipped: archive includes GPL-3.0-or-later espeak-ng data; remove it and comply with notices before app bundling |
| sherpa-kokoro-hi | [`tts-models` / kokoro-multi-lang-v1_0.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2) | 349,886,476 | 362.5 / 382.7 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([Kokoro-82M LICENSE](https://github.com/hexgrad/Kokoro-82M/blob/main/LICENSE)) | Unclear as shipped: archive includes GPL-3.0-or-later espeak-ng data; remove it and comply with notices before app bundling |
| sherpa-kokoro-hi-int8 | [`tts-models` / kokoro-int8-multi-lang-v1_0.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2) | 132,353,410 | 160.9 / 181.1 | Android / iOS / WASM (model compatibility unverified) | [Apache-2.0](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE) | Apache-2.0 ([Kokoro-82M LICENSE](https://github.com/hexgrad/Kokoro-82M/blob/main/LICENSE)) | Unclear as shipped: archive includes GPL-3.0-or-later espeak-ng data; remove it and comply with notices before app bundling |

Size caveat: Download bytes are the precise source payload sizes, not installed size or benchmark disk allocation. For pinned Hugging Face revisions the column sums only the downloaded input files selected by `bench.py` per language (metadata: `/api/models/{repo}/revision/{sha}?blobs=true`); locally generated files do not count. For sherpa archives the column uses the named release asset's size from the [ASR assets](https://api.github.com/repos/k2-fsa/sherpa-onnx/releases/tags/asr-models) or [TTS assets](https://api.github.com/repos/k2-fsa/sherpa-onnx/releases/tags/tts-models). Kokoro languages share the two named archives; sum each archive only once for a shared pack. `Loaded files` and `du` remain measured extracted values. Six ASR archives do not publish a SHA-256; the two Moonshine v2 archives do. TTS archives have published digests. The original desktop run used cached models and did not freshly revalidate them against source digests.

Piper licence evidence: sherpa release model cards link each training dataset and its stated licence, but do not state a licence for the resulting voice weights. Therefore all seven Piper voices remain unclear for redistribution. Source model cards are inside the linked release assets. Hindi cards report CC-BY-NC-SA 4.0 for the dataset; Malayalam arjun/meera cards point to a Kaggle dataset whose licence was not confirmed; rohan points to the IITM IndicTTS licence; alba reports CC BY 4.0 for its dataset; ljspeech reports public domain for its dataset. Dataset terms alone do not settle voice-weight rights.

Kokoro’s model weights include an Apache-2.0 licence. The sherpa release archive also bundles `espeak-ng-data` under GPL-3.0-or-later. The recorded redistribution verdict applies to the archive as provided; app bundling needs a reviewed component plan.

The sherpa engine licence is Apache-2.0, but 1.13.8's Indic TTS path also uses eSpeak NG phonemisation data. Review that GPL-3.0-or-later component for all TTS bundles, including Piper, independently of each voice-weight licence.

## Measured STT results by fixture language

Each candidate was run on every clip. These rows aggregate synthetic voices within each fixture group; the full transcript and per-clip CER/WER/RTF, including any failed clip, are in the timestamped `results.json`. All 12 STT candidates completed all 20 clips with zero per-clip execution errors.

| Candidate | Group | Clips | Mean CER | Mean WER | Median RTF |
|---|---|---:|---:|---:|---:|
| sherpa-indicconformer-ml-int8 | ml | 6 | 0.516 | 0.700 | 0.106 |
| sherpa-indicconformer-ml-int8 | hi | 6 | 0.938 | 1.000 | 0.107 |
| sherpa-indicconformer-ml-int8 | codemix | 2 | 0.957 | 1.000 | 0.103 |
| sherpa-indicconformer-ml-int8 | en | 6 | 0.991 | 1.000 | 0.112 |
| sherpa-indicconformer-hi-int8 | ml | 6 | 0.980 | 1.100 | 0.105 |
| sherpa-indicconformer-hi-int8 | hi | 6 | 0.245 | 0.481 | 0.115 |
| sherpa-indicconformer-hi-int8 | codemix | 2 | 0.957 | 1.167 | 0.115 |
| sherpa-indicconformer-hi-int8 | en | 6 | 0.974 | 1.000 | 0.109 |
| sherpa-shruti-ml | ml | 6 | 0.417 | 0.705 | 0.076 |
| sherpa-shruti-ml | hi | 6 | 1.171 | 1.028 | 0.120 |
| sherpa-shruti-ml | codemix | 2 | 0.520 | 1.091 | 0.058 |
| sherpa-shruti-ml | en | 6 | 0.396 | 0.766 | 0.066 |
| sherpa-shruti-hi | ml | 6 | 0.991 | 1.421 | 0.091 |
| sherpa-shruti-hi | hi | 6 | 0.679 | 0.944 | 0.073 |
| sherpa-shruti-hi | codemix | 2 | 0.529 | 0.924 | 0.051 |
| sherpa-shruti-hi | en | 6 | 0.464 | 0.873 | 0.055 |
| sherpa-whisper-tiny.en-int8 | ml | 6 | 1.145 | 1.650 | 0.065 |
| sherpa-whisper-tiny.en-int8 | hi | 6 | 1.192 | 1.314 | 0.076 |
| sherpa-whisper-tiny.en-int8 | codemix | 2 | 0.258 | 0.530 | 0.052 |
| sherpa-whisper-tiny.en-int8 | en | 6 | 0.163 | 0.388 | 0.068 |
| sherpa-whisper-base.en-int8 | ml | 6 | 0.994 | 1.333 | 0.136 |
| sherpa-whisper-base.en-int8 | hi | 6 | 0.976 | 1.045 | 0.102 |
| sherpa-whisper-base.en-int8 | codemix | 2 | 0.406 | 0.667 | 0.098 |
| sherpa-whisper-base.en-int8 | en | 6 | 0.130 | 0.211 | 0.099 |
| sherpa-whisper-tiny-int8 | ml | 6 | 0.931 | 1.300 | 0.086 |
| sherpa-whisper-tiny-int8 | hi | 6 | 1.092 | 1.211 | 0.078 |
| sherpa-whisper-tiny-int8 | codemix | 2 | 0.301 | 0.742 | 0.066 |
| sherpa-whisper-tiny-int8 | en | 6 | 0.218 | 0.384 | 0.059 |
| sherpa-whisper-base-int8 | ml | 6 | 0.928 | 1.000 | 0.171 |
| sherpa-whisper-base-int8 | hi | 6 | 0.916 | 1.056 | 0.155 |
| sherpa-whisper-base-int8 | codemix | 2 | 0.684 | 0.955 | 0.155 |
| sherpa-whisper-base-int8 | en | 6 | 0.151 | 0.271 | 0.101 |
| sherpa-moonshine-tiny-en-int8 | ml | 6 | 1.363 | 2.005 | 0.019 |
| sherpa-moonshine-tiny-en-int8 | hi | 6 | 0.950 | 1.009 | 0.010 |
| sherpa-moonshine-tiny-en-int8 | codemix | 2 | 0.244 | 0.652 | 0.018 |
| sherpa-moonshine-tiny-en-int8 | en | 6 | 0.176 | 0.321 | 0.024 |
| sherpa-moonshine-base-en-int8 | ml | 6 | 1.011 | 1.300 | 0.015 |
| sherpa-moonshine-base-en-int8 | hi | 6 | 0.964 | 1.018 | 0.028 |
| sherpa-moonshine-base-en-int8 | codemix | 2 | 0.271 | 0.576 | 0.035 |
| sherpa-moonshine-base-en-int8 | en | 6 | 0.106 | 0.199 | 0.042 |
| sherpa-moonshine-v2-tiny-en | ml | 6 | 2.185 | 3.704 | 0.018 |
| sherpa-moonshine-v2-tiny-en | hi | 6 | 1.240 | 1.258 | 0.015 |
| sherpa-moonshine-v2-tiny-en | codemix | 2 | 0.262 | 0.606 | 0.015 |
| sherpa-moonshine-v2-tiny-en | en | 6 | 0.339 | 0.545 | 0.015 |
| sherpa-moonshine-v2-base-en | ml | 6 | 1.150 | 1.633 | 0.022 |
| sherpa-moonshine-v2-base-en | hi | 6 | 1.026 | 1.061 | 0.022 |
| sherpa-moonshine-v2-base-en | codemix | 2 | 0.271 | 0.576 | 0.028 |
| sherpa-moonshine-v2-base-en | en | 6 | 0.269 | 0.333 | 0.028 |

RTF is model processing seconds divided by audio seconds; below 1.0 is faster than real time on this desktop. `ml`, `hi`, `en` and `codemix` are fixture groups, not claims of supported languages. English-only and single-language models were intentionally tried across all groups.

## Measured TTS results

Ten fixed synthetic sentences per language; only speed and memory were measured. Audio output was held in memory and not saved. Speech quality was not assessed.

| Candidate | Loaded files MiB | Load s | Peak RSS MiB | Sentences | Median RTF | Max RTF | Failures |
|---|---:|---:|---:|---:|---:|---:|---:|
| sherpa-piper-ml_IN-arjun | 77.2 | 0.58 | 263.3 | 10/10 | 0.064 | 0.076 | 0 |
| sherpa-piper-ml_IN-arjun-int8 | 34.6 | 1.31 | 209.8 | 10/10 | 0.270 | 0.333 | 0 |
| sherpa-piper-ml_IN-meera | 77.2 | 0.53 | 232.6 | 10/10 | 0.052 | 0.062 | 0 |
| sherpa-piper-ml_IN-meera-int8 | 34.6 | 0.63 | 182.6 | 10/10 | 0.144 | 0.221 | 0 |
| sherpa-piper-hi_IN-pratham | 77.4 | 0.51 | 211.0 | 10/10 | 0.041 | 0.049 | 0 |
| sherpa-piper-hi_IN-pratham-int8 | 34.9 | 1.05 | 169.6 | 10/10 | 0.162 | 0.181 | 0 |
| sherpa-piper-hi_IN-priyamvada | 77.4 | 0.61 | 240.6 | 10/10 | 0.050 | 0.052 | 0 |
| sherpa-piper-hi_IN-priyamvada-int8 | 34.9 | 0.99 | 198.3 | 10/10 | 0.125 | 0.135 | 0 |
| sherpa-piper-hi_IN-rohan | 77.2 | 0.45 | 236.7 | 10/10 | 0.047 | 0.057 | 0 |
| sherpa-piper-hi_IN-rohan-int8 | 34.6 | 0.88 | 201.6 | 10/10 | 0.142 | 0.239 | 0 |
| sherpa-piper-en_GB-alba | 77.4 | 0.72 | 208.4 | 10/10 | 0.045 | 0.055 | 0 |
| sherpa-piper-en_GB-alba-int8 | 35.0 | 1.05 | 166.6 | 10/10 | 0.138 | 0.165 | 0 |
| sherpa-piper-en_US-ljspeech | 77.8 | 0.7 | 235.9 | 10/10 | 0.037 | 0.044 | 0 |
| sherpa-piper-en_US-ljspeech-int8 | 35.6 | 1.16 | 193.6 | 10/10 | 0.113 | 0.128 | 0 |
| sherpa-kokoro-en | 362.5 | 0.89 | 554.2 | 10/10 | 0.368 | 0.410 | 0 |
| sherpa-kokoro-en-int8 | 160.9 | 0.79 | 374.9 | 10/10 | 0.722 | 0.800 | 0 |
| sherpa-kokoro-hi | 362.5 | 0.86 | 561.1 | 10/10 | 0.373 | 0.530 | 0 |
| sherpa-kokoro-hi-int8 | 160.9 | 1.08 | 359.7 | 10/10 | 0.766 | 0.902 | 0 |

## What M6-AYU-08h must check on phones

- Build a demo APK per shortlisted model, with each pack and licence notices identifiable. Test on a low-memory Android phone and a current iPhone; record device model, OS, available RAM and exact model hash.
- For each STT candidate, measure cold/warm load, peak app memory, latency and battery; use the same synthetic fixture corpus plus consented fluent-speaker clips. Report CER/WER by language and code-mix, retaining failures.
- For each TTS voice, measure first-audio latency, synthesis RTF, peak memory, interruption/recovery and battery. Have fluent Malayalam and Hindi reviewers judge pronunciation, names, numbers and code-mixing; timing alone says nothing about quality.
- Confirm offline operation after pack install, app size, storage use, download interruption/retry, model integrity checks and deletion behavior. Review each bundled engine, model and phoneme-data licence for APK and IPA redistribution.

## Reproducibility

Benchmark source: [`scripts/speech-bench/bench.py`](../../scripts/speech-bench/bench.py). Pins and commands: [`scripts/speech-bench/README.md`](../../scripts/speech-bench/README.md). Run: `results/speech-bench/20261212T233747Z`; result artifacts are local and intentionally untracked.
