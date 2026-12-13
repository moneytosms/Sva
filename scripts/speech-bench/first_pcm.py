"""Cached desktop TTS only: first nonempty PCM callback, not speaker playback."""

import argparse
import json
import math
import time
from pathlib import Path

import bench

VOICES = {m["label"]: m for m in bench.MODELS if m["task"] == "tts"}


def first_pcm_ms(generate, clock=time.perf_counter):
    first = None

    def callback(samples, progress):
        nonlocal first
        if first is None and len(samples):
            first = clock()
        return 1  # let synthesis finish, including all later buffers

    start = clock()
    generate(callback)
    return None if first is None else round((first - start) * 1000, 3)


def measure(generate, sentences, repeats, clock=time.perf_counter):
    """One discarded warmup. Never publish a percentile over partial results."""
    rows = []
    try:
        generate(sentences[0], lambda samples, progress: 1)
    except TypeError:
        return {"status": "callback_api_unsupported", "warmP95Ms": None, "rows": rows}
    except Exception:
        return {"status": "warmup_failed", "warmP95Ms": None, "rows": rows}
    for repeat in range(repeats):
        for i, sentence in enumerate(sentences):
            row = {"sentence": i + 1, "repeat": repeat + 1}
            try:
                ms = first_pcm_ms(lambda cb, s=sentence: generate(s, cb), clock)
                if ms is None:
                    row["error"] = "no_nonempty_callback"
                else:
                    row["firstPcmMs"] = ms
            except Exception:
                row["error"] = "generation_failed"
            rows.append(row)
    values = sorted(r["firstPcmMs"] for r in rows if "firstPcmMs" in r)
    complete = bool(values) and len(values) == len(rows)
    return {"status": "measured" if complete else "incomplete", "rows": rows,
            "warmP95Ms": values[math.ceil(0.95 * len(values)) - 1] if complete else None}


def run(voice, models, repeats, threads):
    directory = models / voice["source"]["dir"]
    result = {"model": voice["label"], "metric": "desktop_first_nonempty_pcm_callback_ms",
              "threads": threads, "repeats": repeats, "warmP95Ms": None}
    if not (directory / ".complete").is_file():
        return {**result, "status": "not_cached"}
    try:
        import sherpa_onnx
    except (ImportError, OSError):
        return {**result, "status": "engine_unavailable"}

    result["hardware"] = bench.hardware()
    if sherpa_onnx.__version__ != "1.13.8":
        return {**result, "status": "unsupported_version"}
    try:
        engine, sid, _, _ = bench.load_tts(voice, directory, threads)
        config = sherpa_onnx.GenerationConfig()
        config.sid = sid
        config.speed = 1.0
    except Exception:
        return {**result, "status": "engine_or_config_unavailable"}
    sentences = json.loads((bench.HERE / "sentences.json").read_text(encoding="utf-8"))[voice["lang"]]
    return {**result, **measure(lambda s, cb: engine.generate(s, config, callback=cb), sentences, repeats)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models-dir", type=Path, required=True)
    parser.add_argument("--voice", choices=sorted(VOICES), required=True)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--repeats", type=int, default=3)
    args = parser.parse_args()
    if min(args.threads, args.repeats) < 1:
        parser.error("threads and repeats must be positive")
    result = run(VOICES[args.voice], args.models_dir.expanduser(), args.repeats, args.threads)
    print(json.dumps(result))
    return 0 if result["status"] == "measured" else 1


if __name__ == "__main__":
    raise SystemExit(main())
