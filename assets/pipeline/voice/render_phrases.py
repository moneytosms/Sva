"""Render fixed Ayu phrases with pinned Piper voices into AAC .m4a files.

Reads apps/web/lib/voice/phrases.json and writes apps/web/public/audio/phrases/
plus apps/web/lib/voice/phrases.manifest.json. Voice files come from
rhasspy/piper-voices at the pinned revision and must match the sha256 values in
phrases.json. Each sentence is synthesized alone and joined with a short pause,
then encoded as AAC-LC mono 32 kbps in an MP4 container.
"""

import hashlib
import importlib.metadata
import io
import json
import pathlib
import re
import sys
import urllib.request

import av
import numpy as np
from piper_tts import PiperVoice

ROOT = pathlib.Path(sys.argv[1]).resolve()
CACHE = pathlib.Path(sys.argv[2]).resolve()
SRC = ROOT / "apps/web/lib/voice/phrases.json"
OUT = ROOT / "apps/web/public/audio/phrases"
MANIFEST = ROOT / "apps/web/lib/voice/phrases.manifest.json"
PAUSE_MS = 350
BITRATE = 32000
FRAME = 1024
HF = "https://huggingface.co/rhasspy/piper-voices/resolve/{rev}/{path}"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def voice_path(name):
    region, speaker, quality = name.split("-")
    return f"{region.split('_')[0]}/{region}/{speaker}/{quality}/{name}"


def fetch(name, rev, suffix, want):
    dest = CACHE / f"{name}{suffix}"
    if not dest.exists() or sha(dest.read_bytes()) != want:
        url = HF.format(rev=rev, path=voice_path(name) + suffix)
        dest.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    if sha(dest.read_bytes()) != want:
        raise SystemExit(f"{dest.name}: sha256 does not match phrases.json")
    return dest


def load_voices(src):
    voices = {}
    for locale, v in src["voices"].items():
        if not (v.get("sha256") and v.get("configSha256")):
            raise SystemExit(f"{locale}: voice hashes missing in phrases.json; refusing to render")
        onnx = fetch(v["voice"], v["revision"], ".onnx", v["sha256"])
        cfg = fetch(v["voice"], v["revision"], ".onnx.json", v["configSha256"])
        voices[locale] = PiperVoice.load(str(onnx), config_path=str(cfg))
    return voices


def sentences(text):
    return [s for s in re.split(r"(?<=[.?!।])\s+", text.strip()) if s]


def synth(voice, text):
    chunks = list(voice.synthesize(text))
    return np.concatenate([np.frombuffer(c.audio_int16_bytes, dtype="<i2") for c in chunks])


def render_pcm(voice, text):
    rate = voice.config.sample_rate
    parts = []
    for i, s in enumerate(sentences(text)):
        if i:
            parts.append(np.zeros(rate * PAUSE_MS // 1000, dtype=np.int16))
        parts.append(synth(voice, s))
    return np.concatenate(parts), rate


def encode_m4a(pcm, rate):
    buf = io.BytesIO()
    with av.open(buf, mode="w", format="mp4") as out:
        st = out.add_stream("aac", rate=rate)
        st.layout = "mono"
        st.bit_rate = BITRATE
        flt = pcm.astype(np.float32) / 32768.0
        pos = 0
        for i in range(0, len(flt), FRAME):
            chunk = flt[i:i + FRAME].reshape(1, -1)
            frame = av.AudioFrame.from_ndarray(chunk, format="fltp", layout="mono")
            frame.sample_rate = rate
            frame.pts = pos
            pos += chunk.shape[1]
            for p in st.encode(frame):
                out.mux(p)
        for p in st.encode(None):
            out.mux(p)
    return buf.getvalue()


def main():
    src = json.loads(SRC.read_text(encoding="utf-8"))
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.m4a"):
        old.unlink()
    voices = load_voices(src)
    items = []
    for p in src["phrases"]:
        v = src["voices"][p["locale"]]
        pcm, rate = render_pcm(voices[p["locale"]], p["text"])
        data = encode_m4a(pcm, rate)
        name = f"{p['id']}.{p['locale']}.m4a"
        (OUT / name).write_bytes(data)
        items.append({"id": p["id"], "locale": p["locale"], "text": p["text"], "file": f"/audio/phrases/{name}",
                      "sha256": sha(data), "bytes": len(data), "durationMs": len(pcm) * 1000 // rate,
                      "engine": f"{v['voice']}@{v['revision']}", "license": v["license"], "synthetic": True})
    manifest = {"generator": "assets/pipeline/voice/render_phrases.py",
                "runtime": f"piper-tts {importlib.metadata.version('piper-tts')}, av {av.__version__}, "
                           f"numpy {np.__version__}, {PAUSE_MS} ms sentence pause, AAC-LC mono {BITRATE // 1000} kbps",
                "items": items}
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"rendered {len(items)} phrases")


if __name__ == "__main__":
    main()
