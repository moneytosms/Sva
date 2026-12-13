"""Environment configuration. Every value has a keyless default; no .env is read."""

import os
from dataclasses import dataclass, field
from pathlib import Path


def _flag(name: str) -> bool:
    return os.environ.get(name, "false").strip().lower() == "true"


def _guides_directory() -> str:
    mounted = Path("/src/content/guides")
    return str(mounted if mounted.is_dir() else Path(__file__).resolve().parents[2] / "apps/web/content/guides")


@dataclass(frozen=True)
class Settings:
    stt_provider: str
    tts_provider: str
    extraction_provider: str
    allow_external: bool
    whisper_model_dir: str
    # repr=False: the key must never appear in a logged or printed Settings.
    sarvam_api_key: str = field(default="", repr=False)
    azure_docintel_endpoint: str = field(default="", repr=False)
    azure_docintel_key: str = field(default="", repr=False)
    # Base directory holding indicconformer-ml/ and indicconformer-hi/.
    indic_model_dir: str = "/models"
    answer_model_dir: str = "/models/visit-answers"
    piper_model_dir: str = "/models/piper"
    cloud_speech_provider: str = "sarvam"
    azure_speech_key: str = field(default="", repr=False)
    azure_speech_region: str = field(default="", repr=False)
    guides_dir: str = field(default_factory=_guides_directory)
    # Internal origin of the account server, which serves the routed-provider catalogue.
    account_origin: str = ""
    internal_token: str = field(default="", repr=False)
    # Ayu agent model: sarvam, smallest or compatible (AGENT_BASE_URL, dev only).
    agent_provider: str = "sarvam"
    agent_model: str = "sarvam-105b"
    agent_base_url: str = ""
    smallest_api_key: str = field(default="", repr=False)


def load() -> Settings:
    return Settings(
        stt_provider=os.environ.get("STT_PROVIDER", "local"),
        tts_provider=os.environ.get("TTS_PROVIDER", "local"),
        extraction_provider=os.environ.get("EXTRACTION_PROVIDER", "rules"),
        allow_external=_flag("ALLOW_EXTERNAL_PROVIDERS"),
        whisper_model_dir=os.environ.get("WHISPER_MODEL_DIR", "/models/whisper-base"),
        sarvam_api_key=os.environ.get("SARVAM_API_KEY", "").strip(),
        azure_docintel_endpoint=os.environ.get("AZURE_DOCINTEL_ENDPOINT", "").strip(),
        azure_docintel_key=os.environ.get("AZURE_DOCINTEL_KEY", "").strip(),
        indic_model_dir=os.environ.get("INDIC_MODEL_DIR", "/models"),
        answer_model_dir=os.environ.get("ANSWER_MODEL_DIR", "/models/visit-answers"),
        guides_dir=os.environ.get("GUIDES_DIR") or _guides_directory(),
        piper_model_dir=os.environ.get("PIPER_MODEL_DIR", "/models/piper"),
        cloud_speech_provider=os.environ.get("CLOUD_SPEECH_PROVIDER", "").strip().lower() or "sarvam",
        azure_speech_key=os.environ.get("AZURE_SPEECH_KEY", "").strip(),
        azure_speech_region=os.environ.get("AZURE_SPEECH_REGION", "").strip().lower(),
        account_origin=os.environ.get("ACCOUNT_ORIGIN", "").strip(),
        internal_token=os.environ.get("SVA_INTERNAL_TOKEN", "").strip(),
        agent_provider=os.environ.get("AGENT_PROVIDER", "").strip().lower() or "sarvam",
        agent_model=os.environ.get("AGENT_MODEL", "").strip() or "sarvam-105b",
        agent_base_url=os.environ.get("AGENT_BASE_URL", "").strip(),
        smallest_api_key=os.environ.get("SMALLEST_API_KEY", "").strip(),
    )
