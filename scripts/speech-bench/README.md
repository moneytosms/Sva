# Offline speech bench

Measures on-device speech candidates on a desktop CPU. Results and licence table:
`docs/research/offline-speech-runtime.md`. It measures speed, memory and error rates; it does not judge
whether a model is good enough, and it says nothing about phones.

## Install

Needs Python 3.12 or newer, `ffmpeg` on PATH and about 5 GB free in the models folder's disk.

```sh
python -m venv ~/.cache/sva-speech-venv
~/.cache/sva-speech-venv/bin/pip install -r scripts/speech-bench/requirements.txt
```

Pins (`requirements.txt`): `sherpa-onnx==1.13.8`, `numpy==2.5.5`, `onnx==1.23.2`.

## Run

```sh
~/.cache/sva-speech-venv/bin/python scripts/speech-bench/bench.py --models-dir ~/.cache/sva-speech
```

- Missing models are downloaded once (about 3 GB) and unpacked. Hugging Face files are pinned by
  revision. TTS release archives are checked against the GitHub release asset digest. ASR archives
  use the `asr-models` tag, whose assets do not publish digests. No token is needed; nothing gated is
  used.
- `--only <regex>` selects labels, for example `--only 'shruti|indicconformer'`. All labels start with
  `sherpa-` because every candidate runs through sherpa-onnx.
- `--repeats 3` (STT timing runs) and `--threads 2` are the defaults.
- Output: `results/speech-bench/<UTC>/{results.json,summary.md}`. Do not commit `results/` or models.
- `sentences.json` holds the 10 fixed synthetic TTS sentences per language. They are not natively reviewed.

## Checking STT on sherpa-onnx 2.x

sherpa-onnx 2.0.0 removed espeak-ng, so the Piper and Kokoro Hindi entries fail there. The STT entries
can still be re-run on it from a second venv:

```sh
python -m venv ~/.cache/sva-speech-venv2
~/.cache/sva-speech-venv2/bin/pip install sherpa-onnx==2.0.4 numpy==2.5.5 onnx==1.23.2
~/.cache/sva-speech-venv2/bin/python scripts/speech-bench/bench.py --models-dir ~/.cache/sva-speech \
  --only 'indicconformer|shruti|whisper|moonshine'
```

## Traps

- The IndicConformer export used by the server has no sherpa-onnx metadata. `bench.py` writes a
  `model.sherpa.int8.onnx` and `tokens.txt` beside it; the weights are unchanged.
- sherpa-onnx can abort the process on a bad model. Each model runs in a child process so the others continue.
- A model directory with `.complete` is reused without rechecking its source archive. Remove only a
  cache entry you own if you need the downloader to validate a published archive digest again. Both Moonshine v2 archives and all TTS archives pin published digests. Six older ASR archives have no published digest. The inventory records source download bytes independently from loaded and extracted size.
