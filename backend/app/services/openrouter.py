"""OpenRouter LLM client.

Wraps the OpenAI-compatible Chat Completions endpoint exposed by OpenRouter.
All agents go through this layer so we have one place to swap the model.
"""
import json
import re
from typing import Any, Optional
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import get_settings

settings = get_settings()


class OpenRouterError(RuntimeError):
    pass


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=1, max=8), reraise=True)
async def chat(
    system: str,
    user: str,
    *,
    model: Optional[str] = None,
    temperature: float = 0.4,
    max_tokens: int = 1500,
    json_mode: bool = False,
) -> str:
    """Send a chat completion request and return the assistant text."""
    if not settings.openrouter_api_key:
        raise OpenRouterError(
            "OPENROUTER_API_KEY is not set. Add it to backend/.env"
        )

    url = f"{settings.openrouter_base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": settings.openrouter_app_referrer,
        "X-Title": settings.openrouter_app_title,
    }
    body: dict[str, Any] = {
        "model": model or settings.openrouter_model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(url, headers=headers, json=body)
        if resp.status_code >= 400:
            raise OpenRouterError(f"OpenRouter {resp.status_code}: {resp.text}")
        data = resp.json()

    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as e:
        raise OpenRouterError(f"Unexpected OpenRouter response: {data}") from e


async def chat_json(system: str, user: str, **kwargs) -> dict:
    """Chat and parse JSON. Tolerates fenced code blocks."""
    raw = await chat(system, user, json_mode=True, **kwargs)
    return _parse_json(raw)


def _parse_json(text: str) -> dict:
    text = text.strip()
    # Strip markdown fences if present
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL)
    if fence:
        text = fence.group(1)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Try to recover JSON object from text
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise
