"""Voice endpoints: TTS for agent narration, STT for intake audio, plus a
LLM-driven translate helper used by the multilingual interview flow."""
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from ..services import elevenlabs
from ..services.openrouter import chat_json

router = APIRouter(prefix="/api/voice", tags=["voice"])


class TTSRequest(BaseModel):
    text: str
    voice_id: str | None = None


@router.post("/tts")
async def tts(req: TTSRequest):
    try:
        audio = await elevenlabs.text_to_speech(req.text, req.voice_id)
    except elevenlabs.ElevenLabsError as e:
        raise HTTPException(502, str(e))
    return Response(content=audio, media_type="audio/mpeg")


@router.post("/stt")
async def stt(file: UploadFile = File(...)):
    audio_bytes = await file.read()
    try:
        text = await elevenlabs.speech_to_text(audio_bytes, file.filename or "audio.webm")
    except elevenlabs.ElevenLabsError as e:
        raise HTTPException(502, str(e))
    return {"text": text}


class TranslateRequest(BaseModel):
    texts: list[str]
    target_lang: str  # BCP-47 like "hi-IN", "es-ES", "sw-KE"


_TRANSLATE_SYSTEM = """You are a professional translator working inside an
opportunity-mapping platform for youth.

Translate each input line to the target language (a BCP-47 locale like
hi-IN, es-ES, sw-KE). Keep the friendly, conversational interviewer tone.
Preserve any English proper nouns (city names, company names) as-is.
Preserve placeholders (numbers, identifiers).

Return STRICT JSON shaped like: {"translations": ["...", "...", ...]}
The translations array MUST have exactly the same number of items as the
input, in the same order."""


@router.post("/translate")
async def translate(req: TranslateRequest):
    """Translate a list of English strings to the target language. Used by
    the interview to localise the question script. If the target is English
    or the LLM is unavailable, returns the original strings unchanged."""
    if not req.texts:
        return {"translations": []}
    if req.target_lang.lower().startswith("en"):
        return {"translations": req.texts}

    user = (
        f"Target language (BCP-47): {req.target_lang}\n\n"
        f"Lines to translate (one per item):\n"
        + "\n".join(f"{i + 1}. {t}" for i, t in enumerate(req.texts))
    )
    try:
        out = await chat_json(_TRANSLATE_SYSTEM, user, temperature=0.2, max_tokens=2400)
        translations = out.get("translations") if isinstance(out, dict) else None
        if not isinstance(translations, list) or len(translations) != len(req.texts):
            return {"translations": req.texts}
        return {"translations": [str(t) for t in translations]}
    except Exception:
        # Silent fallback — interview should never fail just because translation hiccups.
        return {"translations": req.texts}
