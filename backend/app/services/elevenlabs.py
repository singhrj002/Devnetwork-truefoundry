"""ElevenLabs voice client.

Two operations:
- text_to_speech: synthesize agent narration to MP3 bytes
- speech_to_text: transcribe an uploaded audio file via Scribe
"""
from typing import Optional
import httpx

from ..config import get_settings

settings = get_settings()

BASE = "https://api.elevenlabs.io/v1"


class ElevenLabsError(RuntimeError):
    pass


async def text_to_speech(text: str, voice_id: Optional[str] = None) -> bytes:
    if not settings.elevenlabs_api_key:
        raise ElevenLabsError("ELEVENLABS_API_KEY is not set. Add it to backend/.env")
    voice = voice_id or settings.elevenlabs_voice_id
    url = f"{BASE}/text-to-speech/{voice}"
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    body = {
        "text": text,
        "model_id": settings.elevenlabs_model_id,
        "voice_settings": {"stability": 0.45, "similarity_boost": 0.75},
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(url, headers=headers, json=body)
        if resp.status_code >= 400:
            raise ElevenLabsError(f"ElevenLabs TTS {resp.status_code}: {resp.text}")
        return resp.content


async def speech_to_text(audio_bytes: bytes, filename: str = "audio.webm") -> str:
    if not settings.elevenlabs_api_key:
        raise ElevenLabsError("ELEVENLABS_API_KEY is not set. Add it to backend/.env")
    url = f"{BASE}/speech-to-text"
    headers = {"xi-api-key": settings.elevenlabs_api_key}
    files = {"file": (filename, audio_bytes, "application/octet-stream")}
    data = {"model_id": settings.elevenlabs_stt_model}
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(url, headers=headers, files=files, data=data)
        if resp.status_code >= 400:
            raise ElevenLabsError(f"ElevenLabs STT {resp.status_code}: {resp.text}")
        payload = resp.json()
    # Scribe returns { "text": "..." } or similar.
    return payload.get("text") or payload.get("transcription") or ""
