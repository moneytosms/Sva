#!/usr/bin/env python3
"""Desktop benchmark of offline speech runtime candidates (all through sherpa-onnx, CPU only).

Measurement only, no pass/fail. STT runs every candidate on every fixture clip (the clip list, CER/WER
and script check of scripts/stt_bench.py); TTS synthesizes sentences.json and reports speed and memory,
never quality. Each model runs in its own child process so load time and peak RSS are per model.
Missing model files are downloaded into --models-dir. Audio is never written to disk.

Usage: python scripts/speech-bench/bench.py --models-dir <dir> [--only <regex>] [--repeats 3] [--threads 2]
Writes results/speech-bench/<UTC>/{results.json,summary.md}. Needs ffmpeg on PATH.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import platform
import re
import shutil
import statistics
import subprocess
import sys
import tarfile
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from indic_journey import err_rates, script_of  # noqa: E402
from stt_bench import INDIC_CHUNK_S, fixture_clips  # noqa: E402

GH = "https://github.com/k2-fsa/sherpa-onnx/releases/download"
HF = "https://huggingface.co"
LANG = {"en-IN": "en", "ml-IN": "ml", "hi-IN": "hi"}
TTS_SHA256 = {
    "vits-piper-ml_IN-arjun-medium.tar.bz2": "3058d098e8b1ffcdd6069e96b1d492f319333235912a627c309c7c54cea59acf",
    "vits-piper-ml_IN-arjun-medium-int8.tar.bz2": "4d0b2a58157604b589cddc54884ffd2618b097d15155b254c34bd21830659832",
    "vits-piper-ml_IN-meera-medium.tar.bz2": "c8d870441e60870b7e8781c26eb22104aff51587b63bee94aba5e5f6c9fbb71f",
    "vits-piper-ml_IN-meera-medium-int8.tar.bz2": "e4e87086c39c477a538cf42e8a3337f6d6ebce8ef2b2e6dfa61bc28b129d341c",
    "vits-piper-hi_IN-pratham-medium.tar.bz2": "2084d321e1d2752f2b64ed3012ba27751df01a80da46f52920098cdcb7e35648",
    "vits-piper-hi_IN-pratham-medium-int8.tar.bz2": "20f568c56207c13b9a0d9478aec8b7d1449122e618aeebc7211f6abc942b58b7",
    "vits-piper-hi_IN-priyamvada-medium.tar.bz2": "399d91cc97eb288725633261f26b715f9a971e3bf7ec4fa1d7910cd0080d37eb",
    "vits-piper-hi_IN-priyamvada-medium-int8.tar.bz2": "2997c7bbc211e524af83dfdffe7712942f10bd76c079a526af2e09d1f36a92f2",
    "vits-piper-hi_IN-rohan-medium.tar.bz2": "f0bb7781724951e9c90c49f68abfe821cffcbc198a9ae0031366d045a6ad5488",
    "vits-piper-hi_IN-rohan-medium-int8.tar.bz2": "b306822fe16516d3c882e070a7205d781524bd9e8f2d121c3da3e504afe20e05",
    "vits-piper-en_GB-alba-medium.tar.bz2": "fcd45962906933eec4431d3688f7d74aaac8713c87c6717f91fd3b23463aa1a1",
    "vits-piper-en_GB-alba-medium-int8.tar.bz2": "f7581d123ae977f64f3032bb247d4deeac8440e881d918d36fdd36d8f1030fb7",
    "vits-piper-en_US-ljspeech-medium.tar.bz2": "3dfb4b759d8be032a4903a9538d128b0fda2a06ab1de6cbc2d93a97e2dd83dba",
    "vits-piper-en_US-ljspeech-medium-int8.tar.bz2": "24dc3bd77dd48c291e52c297878d3437c9492f245d823d7f6a06c4bbb67f4b6b",
    "kokoro-multi-lang-v1_0.tar.bz2": "60703707bc05ccd48d60e1eb723f38b07d6e474795a0b6a588d7220400e0f7a4",
    "kokoro-int8-multi-lang-v1_0.tar.bz2": "72c347230107ef8a31098ec4d468a605244beef5f1ed00db97efa13518800653",
}
# Speaker ids inside kokoro-multi-lang-v1_0 voices.bin (model metadata key speaker_names).
KOKORO_SID = {"en": 3, "hi": 31}  # af_heart, hf_alpha


def tar(release: str, name: str, sha256: str) -> dict:
    archive = f"{name}.tar.bz2"
    return {"url": f"{GH}/{release}/{archive}", "dir": name,
            "sha256": sha256 or TTS_SHA256.get(archive, "")}


def hf(repo: str, revision: str, folder: str, files: list[str], dirname: str) -> dict:
    return {"repo": repo, "revision": revision, "folder": folder, "files": files, "dir": dirname}


def stt(label: str, engine: str, source: dict, **extra: str) -> dict:
    return {"label": f"sherpa-{label}", "task": "stt", "engine": engine, "source": source, **extra}


def tts(label: str, engine: str, lang: str, source: dict) -> dict:
    return {"label": f"sherpa-{label}", "task": "tts", "engine": engine, "lang": lang, "source": source}


INDIC_FILES = ["model.int8.onnx", "vocab.txt"]
SHRUTI_REV = "77a3b4cdb7e3c80e7ba4dc814853c8474788df97"
SHRUTI_FILES = ["preprocess.onnx", "encode.onnx", "uncached_decode.onnx", "cached_decode.onnx", "tokens.txt"]

# Candidate list, config in one place.
MODELS = [
    # Same pinned weights the server ships (backend/Dockerfile); sherpa metadata is added locally.
    stt("indicconformer-ml-int8", "nemo_ctc", hf("OpenVoiceOS/ai4bharat-indicconformer-ml-onnx",
        "e3c79c0a33835432119fd27bf7d53a40138a6401", "", INDIC_FILES, "indicconformer-ml")),
    stt("indicconformer-hi-int8", "nemo_ctc", hf("OpenVoiceOS/ai4bharat-indicconformer-hi-onnx",
        "8960b8611af5b8c375d442d52907360176410c8b", "", INDIC_FILES, "indicconformer-hi")),
    stt("shruti-ml", "moonshine", hf("udgamlabs/Shruti-ONNX", SHRUTI_REV, "ml/sherpa-onnx", SHRUTI_FILES, "shruti-ml")),
    stt("shruti-hi", "moonshine", hf("udgamlabs/Shruti-ONNX", SHRUTI_REV, "hi/sherpa-onnx", SHRUTI_FILES, "shruti-hi")),
    stt("whisper-tiny.en-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-tiny.en", ""), prefix="tiny.en"),
    stt("whisper-base.en-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-base.en", ""), prefix="base.en"),
    stt("whisper-tiny-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-tiny", ""), prefix="tiny"),
    stt("whisper-base-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-base", ""), prefix="base"),
    stt("moonshine-tiny-en-int8", "moonshine", tar("asr-models", "sherpa-onnx-moonshine-tiny-en-int8", "")),
    stt("moonshine-base-en-int8", "moonshine", tar("asr-models", "sherpa-onnx-moonshine-base-en-int8", "")),
    stt("moonshine-v2-tiny-en", "moonshine_v2", tar("asr-models", "sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27",
        "9ec31b342d8fa3240c3b81b8f82e1cf7e3ac467c93ca5a999b741d5887164f8d")),
    stt("moonshine-v2-base-en", "moonshine_v2", tar("asr-models", "sherpa-onnx-moonshine-base-en-quantized-2026-02-27",
        "43232c1d13013d37317163baec3135bd771a186a4356f28c889bab453bb0e891")),
    # Larger and Indic-capable follow-up candidates. The asr-models archives publish no digest; ensure()
    # writes the computed SHA-256 to .source-sha256 so a later pin can compare against it.
    stt("parakeet-tdt-ctc-110m-en-int8", "nemo_ctc_plain",
        tar("asr-models", "sherpa-onnx-nemo-parakeet_tdt_ctc_110m-en-36000-int8", "")),
    stt("parakeet-tdt-0.6b-v2-en-int8", "nemo_transducer", tar("asr-models", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8", "")),
    stt("zipformer-gigaspeech-en-int8", "transducer", tar("asr-models", "sherpa-onnx-zipformer-gigaspeech-2023-12-12", "")),
    stt("whisper-distil-small.en-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-distil-small.en", ""),
        prefix="distil-small.en"),
    stt("whisper-small-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-small", ""), prefix="small"),
    stt("whisper-turbo-int8", "whisper", tar("asr-models", "sherpa-onnx-whisper-turbo", ""), prefix="turbo"),
    stt("dolphin-base-int8", "dolphin", tar("asr-models", "sherpa-onnx-dolphin-base-ctc-multi-lang-int8-2025-04-02", "")),
    stt("dolphin-small-int8", "dolphin", tar("asr-models", "sherpa-onnx-dolphin-small-ctc-multi-lang-int8-2025-04-02", "")),
    stt("omnilingual-300m-int8", "omnilingual",
        tar("asr-models", "sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12", "")),
    stt("omnilingual-1b-int8", "omnilingual",
        tar("asr-models", "sherpa-onnx-omnilingual-asr-1600-languages-1B-ctc-int8-2025-11-12", "")),
    *[tts(f"piper-{voice}{suffix}", "vits", voice.split("_")[0], tar("tts-models", f"vits-piper-{voice}-medium{suffix}", ""))
      for voice in ("ml_IN-arjun", "ml_IN-meera", "hi_IN-pratham", "hi_IN-priyamvada", "hi_IN-rohan", "en_GB-alba", "en_US-ljspeech")
      for suffix in ("", "-int8")],
    *[tts(f"kokoro-{lang}{suffix}", "kokoro", lang, tar("tts-models", f"kokoro{suffix}-multi-lang-v1_0", ""))
      for lang in ("en", "hi") for suffix in ("", "-int8")],
]


def fetch(url: str, dest: Path) -> None:
    part = dest.with_name(dest.name + ".part")
    with urllib.request.urlopen(url, timeout=120) as r, part.open("wb") as f:
        shutil.copyfileobj(r, f, 1 << 20)
    part.rename(dest)


def sha256(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def ensure(source: dict, models: Path) -> Path:
    """Download and unpack one candidate if it is not already in the models folder."""
    out = models / source["dir"]
    done = out / ".complete"
    if done.is_file():
        return out
    models.mkdir(parents=True, exist_ok=True)
    if "url" in source:
        archive = models / source["url"].rsplit("/", 1)[1]
        if not archive.is_file():
            print(f"  download {source['url']}", flush=True)
            fetch(source["url"], archive)
        digest = sha256(archive)
        if source["sha256"] and digest != source["sha256"]:
            raise RuntimeError(f"sha256 mismatch for {archive}")
        with tarfile.open(archive) as t:
            t.extractall(models, filter="data")
        (out / ".source-sha256").write_text(f"{digest}  {archive.name}\n")
        archive.unlink()
    else:
        out.mkdir(exist_ok=True)
        for name in source["files"]:
            path = f"{source['folder']}/{name}".lstrip("/")
            print(f"  download {source['repo']}/{path}", flush=True)
            fetch(f"{HF}/{source['repo']}/resolve/{source['revision']}/{path}", out / name)
    done.touch()
    return out


def add_nemo_metadata(d: Path) -> None:
    """The onnx-asr export lacks the metadata and tokens file sherpa-onnx reads; weights are unchanged."""
    model, tokens = d / "model.sherpa.int8.onnx", d / "tokens.txt"
    if model.is_file() and tokens.is_file():
        return
    import onnx

    m = onnx.load(str(d / "model.int8.onnx"))
    vocab = (d / "vocab.txt").read_text(encoding="utf-8").splitlines()
    meta = {"model_type": "EncDecCTCModelBPE", "vocab_size": str(len(vocab) - 1), "subsampling_factor": "4",
            "normalize_type": "per_feature", "version": "1", "model_author": "AI4Bharat"}
    onnx.helper.set_model_props(m, meta)
    onnx.save(m, str(model))
    shutil.copyfile(d / "vocab.txt", tokens)


def peak_rss_mib() -> float:
    # Not getrusage: ru_maxrss survives exec, so a child would inherit the parent's peak.
    status = Path("/proc/self/status").read_text()
    return round(int(re.search(r"VmHWM:\s+(\d+)", status)[1]) / 1024, 1)


def sizes(paths: list[Path]) -> dict:
    """MiB of each file (or folder, summed) that the runtime actually loads: what an app would ship."""
    out = {}
    for p in paths:
        files = p.rglob("*") if p.is_dir() else [p]
        out[p.name] = round(sum(f.stat().st_size for f in files if f.is_file()) / 2**20, 2)
    return out


def decode_audio(path: str):
    import numpy as np

    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def recognizer(m: dict, d: Path, lang: str, threads: int):
    """Returns the recognizer and the model files it loaded."""
    import sherpa_onnx

    make = sherpa_onnx.OfflineRecognizer
    if m["engine"] == "nemo_ctc":
        files = {"model": d / "model.sherpa.int8.onnx", "tokens": d / "tokens.txt"}
        return make.from_nemo_ctc(**{k: str(v) for k, v in files.items()}, num_threads=threads), list(files.values())
    one_file = {"nemo_ctc_plain": make.from_nemo_ctc, "dolphin": make.from_dolphin_ctc,
                "omnilingual": make.from_omnilingual_asr_ctc}
    if m["engine"] in one_file:
        # Language-agnostic single-file CTC models: no language hint is passed (Dolphin and Omnilingual
        # detect it themselves), so every clip is a blind run.
        files = {"model": first(d, "model.int8.onnx", "model.onnx"), "tokens": d / "tokens.txt"}
        return one_file[m["engine"]](**{k: str(v) for k, v in files.items()}, num_threads=threads), list(files.values())
    if m["engine"] in ("transducer", "nemo_transducer"):
        files = {part: first(d, f"{part}*.int8.onnx", f"{part}*.onnx") for part in ("encoder", "decoder", "joiner")}
        files["tokens"] = d / "tokens.txt"
        kind = {"model_type": "nemo_transducer"} if m["engine"] == "nemo_transducer" else {}
        return (make.from_transducer(**{k: str(v) for k, v in files.items()}, **kind, num_threads=threads),
                list(files.values()))
    if m["engine"] == "whisper":
        p = m["prefix"]
        files = {"encoder": d / f"{p}-encoder.int8.onnx", "decoder": d / f"{p}-decoder.int8.onnx", "tokens": d / f"{p}-tokens.txt"}
        build, extra = make.from_whisper, {"language": "en" if p.endswith(".en") else lang}
    elif m["engine"] == "moonshine_v2":
        files = {"encoder": d / "encoder_model.ort", "decoder": d / "decoder_model_merged.ort", "tokens": d / "tokens.txt"}
        build, extra = make.from_moonshine_v2, {}
    else:
        suffix = ".int8.onnx" if (d / "encode.int8.onnx").is_file() else ".onnx"
        files = {"preprocessor": d / "preprocess.onnx", "encoder": d / f"encode{suffix}",
                 "uncached_decoder": d / f"uncached_decode{suffix}", "cached_decoder": d / f"cached_decode{suffix}",
                 "tokens": d / "tokens.txt"}
        build, extra = make.from_moonshine, {}
    return build(**{k: str(v) for k, v in files.items()}, **extra, num_threads=threads), list(files.values())


def first(d: Path, *patterns: str) -> Path:
    """First file matching the patterns in order: archives name the same part differently (epoch tags, int8)."""
    for pattern in patterns:
        hits = sorted(d.glob(pattern))
        if hits:
            return hits[0]
    raise FileNotFoundError(f"none of {patterns} in {d}")


def stt_worker(m: dict, d: Path, repeats: int, threads: int) -> dict:
    clips = fixture_clips()
    per_lang = m["engine"] == "whisper" and not m["prefix"].endswith(".en")
    cache: dict = {}
    load_s = 0.0
    used: list[Path] = []
    rows = []

    def get(lang: str):
        nonlocal load_s, used
        key = lang if per_lang else ""
        if key not in cache:
            t = time.perf_counter()
            cache[key], used = recognizer(m, d, lang, threads)
            load_s = load_s or round(time.perf_counter() - t, 2)
        return cache[key]

    for c in clips:
        row = {k: c[k] for k in ("id", "group", "voice", "locale", "ref")}
        rows.append(row)
        try:
            asr = get(LANG[c["locale"]])
            audio = decode_audio(c["path"])
            seconds, texts = [], []
            for _ in range(repeats):
                t = time.perf_counter()
                parts = []
                # Same 20 s cut as the server's IndicConformer path; Whisper also has a 30 s window.
                for i in range(0, len(audio), INDIC_CHUNK_S * 16000):
                    s = asr.create_stream()
                    s.accept_waveform(16000, audio[i:i + INDIC_CHUNK_S * 16000])
                    asr.decode_stream(s)
                    parts.append(s.result.text.strip())
                seconds.append(time.perf_counter() - t)
                texts.append(" ".join(p for p in parts if p))
            cer, wer = err_rates(c["ref"], texts[0])
            row.update(audioSeconds=round(len(audio) / 16000, 2), text=texts[0], cer=cer, wer=wer,
                       scriptOk=script_of(texts[0]) == script_of(c["ref"]), seconds=[round(x, 3) for x in seconds],
                       rtf=round(statistics.median(seconds) / (len(audio) / 16000), 3))
        except Exception as e:  # a failed clip is a result, not a reason to stop
            row["error"] = f"{type(e).__name__}: {e}"
    return {"loadSeconds": load_s, "files": sizes(used), "rows": rows}


def load_tts(m: dict, d: Path, threads: int):
    import sherpa_onnx

    data = str(d / "espeak-ng-data")
    if m["engine"] == "vits":
        model = next(d.glob("*.onnx"))
        config = sherpa_onnx.OfflineTtsModelConfig(
            vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=str(model), tokens=str(d / "tokens.txt"), data_dir=data),
            num_threads=threads)
        used = [model, d / "tokens.txt", d / "espeak-ng-data"]
        sid = 0
    else:
        model = next(d.glob("model*.onnx"))
        config = sherpa_onnx.OfflineTtsModelConfig(
            kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
                model=str(model), voices=str(d / "voices.bin"), tokens=str(d / "tokens.txt"), data_dir=data,
                lexicon=f"{d / 'lexicon-us-en.txt'},{d / 'lexicon-zh.txt'}", lang="en-us" if m["lang"] == "en" else m["lang"]),
            num_threads=threads)
        used = [model, *(d / n for n in ("voices.bin", "tokens.txt", "lexicon-us-en.txt", "lexicon-zh.txt", "espeak-ng-data"))]
        sid = KOKORO_SID[m["lang"]]
    t = time.perf_counter()
    engine = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=config))
    load_s = round(time.perf_counter() - t, 2)
    return engine, sid, used, load_s


def tts_worker(m: dict, d: Path, threads: int) -> dict:
    engine, sid, used, load_s = load_tts(m, d, threads)
    rows = []
    for i, text in enumerate(json.loads((HERE / "sentences.json").read_text(encoding="utf-8"))[m["lang"]]):
        row: dict = {"id": f"{m['lang']}-{i + 1:02d}"}
        rows.append(row)
        try:
            t = time.perf_counter()
            audio = engine.generate(text, sid=sid, speed=1.0)
            sec = time.perf_counter() - t
            dur = len(audio.samples) / audio.sample_rate if audio.sample_rate else 0
            if not dur:
                raise RuntimeError("no audio produced")
            row.update(seconds=round(sec, 3), audioSeconds=round(dur, 2), rtf=round(sec / dur, 3))
        except Exception as e:
            row["error"] = f"{type(e).__name__}: {e}"
    return {"loadSeconds": load_s, "files": sizes(used), "rows": rows}


def worker(label: str, model_dir: str, repeats: int, threads: int) -> None:
    m = next(x for x in MODELS if x["label"] == label)
    import sherpa_onnx  # noqa: F401  imported before the baseline so it is not charged to the model

    base = peak_rss_mib()
    d = Path(model_dir)
    res = stt_worker(m, d, repeats, threads) if m["task"] == "stt" else tts_worker(m, d, threads)
    print(json.dumps({**res, "rssBeforeLoadMiB": base, "peakRssMiB": peak_rss_mib()}, ensure_ascii=False))


def mean(xs: list[float]) -> float:
    return round(statistics.mean(xs), 3)


def summary(meta: dict) -> str:
    hw = meta["hardware"]
    L = [f"# Offline speech bench `{meta['stamp']}`", "",
         f"Desktop x86_64, not a phone: {hw['cpu']}, {hw['os']}, sherpa-onnx {hw['sherpaOnnx']}, "
         f"{meta['threads']} threads, {meta['repeats']} STT repeats. Fixture clips are synthetic and short.", "",
         "## Models", "", "| Model | Task | Loaded files MiB | Load s | Peak RSS MiB | Failed items |", "| --- | --- | --- | --- | --- | --- |"]
    for m in meta["models"]:
        failed = m.get("error", "").strip().splitlines()[-1:] or [str(sum("error" in r for r in m.get("rows", [])))]
        L.append(f"| {m['label']} | {m['task']} | {round(sum(m.get('files', {}).values()), 1) or ''} | {m.get('loadSeconds', '')} | "
                 f"{m.get('peakRssMiB', '')} | {failed[0][:120]} |")
    L += ["", "## STT by clip language and synthetic voice", "",
          "| Model | Group | Voice | Clips | CER | WER | Script ok | Median RTF |", "| --- | --- | --- | --- | --- | --- | --- | --- |"]
    for m in meta["models"]:
        ok = [r for r in m.get("rows", []) if m["task"] == "stt" and "error" not in r]
        for g in ("ml", "hi", "codemix", "en"):
            for v in ("espeak", "mms"):
                b = [r for r in ok if r["group"] == g and r["voice"] == v]
                if b:
                    L.append(f"| {m['label']} | {g} | {v} | {len(b)} | {mean([r['cer'] for r in b])} | {mean([r['wer'] for r in b])} | "
                             f"{sum(r['scriptOk'] for r in b)}/{len(b)} | {round(statistics.median(r['rtf'] for r in b), 3)} |")
    L += ["", "## TTS speed (quality not measured)", "", "| Model | Sentences | Median RTF | Max RTF |", "| --- | --- | --- | --- |"]
    for m in meta["models"]:
        ok = [r for r in m.get("rows", []) if m["task"] == "tts" and "error" not in r]
        if ok:
            L.append(f"| {m['label']} | {len(ok)} | {round(statistics.median(r['rtf'] for r in ok), 3)} | {max(r['rtf'] for r in ok)} |")
    L += ["", "## STT per clip", "", "| Model | Clip | CER | WER | RTF | Transcript or error |", "| --- | --- | --- | --- | --- | --- |"]
    for m in meta["models"]:
        for r in m.get("rows", []):
            if m["task"] == "stt":
                t = (r.get("error") or r["text"]).replace("|", "/").replace("\n", " ")[:90]
                L.append(f"| {m['label']} | {r['id']} | {r.get('cer', '')} | {r.get('wer', '')} | {r.get('rtf', '')} | {t} |")
    return "\n".join(L) + "\n"


def hardware() -> dict:
    import sherpa_onnx

    cpu = next((x.split(":", 1)[1].strip() for x in Path("/proc/cpuinfo").read_text().splitlines() if x.startswith("model name")),
               platform.processor())
    os_name = platform.freedesktop_os_release().get("PRETTY_NAME")
    return {"cpu": cpu, "os": os_name, "kernel": platform.release(), "python": platform.python_version(),
            "sherpaOnnx": sherpa_onnx.__version__}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--models-dir", required=True)
    ap.add_argument("--only", default=None, help="regex on model label")
    ap.add_argument("--repeats", type=int, default=3)
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--worker", nargs=2, metavar=("LABEL", "MODEL_DIR"))
    a = ap.parse_args()
    if a.worker:
        worker(a.worker[0], a.worker[1], a.repeats, a.threads)
        return
    stamp = dt.datetime.now(dt.UTC).strftime("%Y%m%dT%H%M%SZ")
    out = ROOT / "results" / "speech-bench" / stamp
    out.mkdir(parents=True, exist_ok=True)
    meta = {"stamp": stamp, "repeats": a.repeats, "threads": a.threads, "hardware": hardware(), "models": []}
    for m in MODELS:
        if a.only and not re.search(a.only, m["label"]):
            continue
        print(f"== {m['label']}", flush=True)
        entry = dict(m)
        meta["models"].append(entry)
        try:
            d = ensure(m["source"], Path(a.models_dir).expanduser())
            entry["dirFiles"] = sizes(sorted(d.iterdir()))
            if m["engine"] == "nemo_ctc":
                add_nemo_metadata(d)
            p = subprocess.run([sys.executable, __file__, "--models-dir", a.models_dir, "--repeats", str(a.repeats),
                                "--threads", str(a.threads), "--worker", m["label"], str(d)], capture_output=True, text=True)
            if p.returncode != 0:
                entry["error"] = f"exit {p.returncode}: {p.stderr[-2000:]}"
            else:
                entry.update(json.loads(p.stdout.strip().splitlines()[-1]))
        except Exception as e:
            entry["error"] = f"{type(e).__name__}: {e}"
        if "error" in entry:
            print(f"  failed: {entry['error'][-300:]}", flush=True)
        (out / "results.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        (out / "summary.md").write_text(summary(meta), encoding="utf-8")
    print(out)
    if not any("rows" in m for m in meta["models"]):
        sys.exit("no candidate produced results")


if __name__ == "__main__":
    main()
