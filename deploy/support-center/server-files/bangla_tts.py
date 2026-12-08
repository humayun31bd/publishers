import io
import os
from pathlib import Path
from threading import Lock
from typing import Any


MODEL_REPO = "BosonLab/chatterbox-bangla"
MODEL_REVISION = "025a56f71bef7fddc9ee878c9e9557d2ca559499"
MODEL_FILES = ("conds.pt", "s3gen.safetensors", "t3_cfg.safetensors", "tokenizer.json", "ve.safetensors")


class TTSUnavailableError(RuntimeError):
    pass


class TTSBusyError(RuntimeError):
    pass


class BanglaTTSService:
    def __init__(self):
        self._model: Any | None = None
        self._lock = Lock()

    def synthesize(self, text: str) -> bytes:
        # CPU synthesis can take over a minute. Refuse extra work instead of queueing it unbounded.
        if not self._lock.acquire(timeout=60):
            raise TTSBusyError("Bangla voice is busy with another reply. Please try again shortly.")
        try:
            model = self._get_model()
            try:
                import soundfile
            except ImportError as exc:
                raise TTSUnavailableError(
                    "Local Bangla TTS requires its optional dependencies. "
                    "Follow the setup instructions in README.md."
                ) from exc
            audio = model.generate(text).squeeze().numpy()
            output = io.BytesIO()
            soundfile.write(output, audio, model.sr, format="WAV", subtype="PCM_16")
            return output.getvalue()
        finally:
            self._lock.release()

    def _get_model(self) -> Any:
        if self._model is None:
            self._model = self._load_model()
        return self._model

    @staticmethod
    def _load_model() -> Any:
        os.environ.setdefault("TQDM_DISABLE", "1")
        try:
            import torch
            from chatterbox.models.s3gen import S3Gen
            from chatterbox.models.t3 import T3
            from chatterbox.models.t3.modules.t3_config import T3Config
            from chatterbox.models.tokenizers import EnTokenizer
            from chatterbox.models.voice_encoder import VoiceEncoder
            from chatterbox.tts import ChatterboxTTS, Conditionals
            from huggingface_hub import snapshot_download
            from safetensors.torch import load_file
        except ImportError as exc:
            raise TTSUnavailableError(
                "Local Bangla TTS requires Python 3.12 and the optional packages in "
                "backend/requirements-tts.txt. Follow the setup instructions in README.md."
            ) from exc

        torch.set_num_threads(4)
        configured_dir = os.getenv("CHATTERBOX_MODEL_DIR")
        if configured_dir:
            model_dir = Path(configured_dir)
        else:
            model_dir = Path(
                snapshot_download(
                    repo_id=MODEL_REPO,
                    revision=MODEL_REVISION,
                    allow_patterns=list(MODEL_FILES),
                )
            )

        missing_files = [name for name in MODEL_FILES if not (model_dir / name).is_file()]
        if missing_files:
            raise FileNotFoundError(
                f"Missing Chatterbox Bangla model files in {model_dir}: {', '.join(missing_files)}"
            )

        device = "cpu"
        ve = VoiceEncoder()
        ve.load_state_dict(load_file(model_dir / "ve.safetensors"))
        ve.to(device).eval()

        t3_state = load_file(model_dir / "t3_cfg.safetensors")
        if "model" in t3_state:
            t3_state = t3_state["model"][0]
        t3_config = T3Config()
        t3_config.text_tokens_dict_size = t3_state["text_emb.weight"].shape[0]
        t3 = T3(hp=t3_config)
        t3.load_state_dict(t3_state)
        t3.to(device).eval()

        s3gen = S3Gen()
        s3gen.load_state_dict(load_file(model_dir / "s3gen.safetensors"), strict=False)
        s3gen.to(device).eval()

        tokenizer = EnTokenizer(str(model_dir / "tokenizer.json"))
        conds = Conditionals.load(model_dir / "conds.pt", map_location=device).to(device)
        return ChatterboxTTS(t3, s3gen, ve, tokenizer, device, conds=conds)


bangla_tts_service = BanglaTTSService()
