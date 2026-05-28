"""LLM client for Lumen — speaks the OpenAI-compatible Chat Completions
protocol so we can point at any compatible upstream.

Routing precedence:
  1. **TrueFoundry AI Gateway** (recommended for production / hackathon
     resilience demo) — set TRUEFOUNDRY_API_KEY + TRUEFOUNDRY_BASE_URL.
     The gateway handles cross-provider failover (OpenRouter → Anthropic →
     Google direct), retries, caching and observability.
  2. **OpenRouter** (default) — set OPENROUTER_API_KEY only.

Both targets use the identical `/chat/completions` shape; we only switch
URL + auth header + the optional Title/Referrer headers.

Chaos mode (LUMEN_CHAOS_MODE=on or =0.30): intentionally fails a fraction
of LLM calls so the demo video can showcase Lumen's deterministic
synthesizer fallbacks. Each agent has a hand-tuned `_fallback()` that runs
when this client raises — the user-visible UX keeps streaming uninterrupted.
"""
import json
import os
import random
import re
from typing import Any, Optional
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import get_settings

settings = get_settings()


class OpenRouterError(RuntimeError):
    """Raised when the upstream LLM call fails. Caught by each agent's
    `run()` so the deterministic synthesizer can take over."""


def _gateway_config() -> tuple[str, str, dict[str, str]]:
    """Pick the gateway to call. TrueFoundry wins if configured; otherwise
    OpenRouter. Returns (base_url, api_key, extra_headers)."""
    tfy_key = os.getenv("TRUEFOUNDRY_API_KEY", "").strip()
    tfy_base = os.getenv("TRUEFOUNDRY_BASE_URL", "").strip().rstrip("/")
    if tfy_key and tfy_base:
        return tfy_base, tfy_key, {"X-TFY-Source": "lumen-hackathon"}
    return (
        settings.openrouter_base_url,
        settings.openrouter_api_key,
        {
            "HTTP-Referer": settings.openrouter_app_referrer,
            "X-Title": settings.openrouter_app_title,
        },
    )


def _chaos_rate() -> float:
    """0.0–1.0 fraction of LLM calls that should fail. Set via env:
       LUMEN_CHAOS_MODE=off | on | 0.30
    Used to demo the deterministic fallback chain in the video.
    """
    raw = os.getenv("LUMEN_CHAOS_MODE", "off").strip().lower()
    if raw in ("off", "0", "false", ""):
        return 0.0
    if raw in ("on", "true"):
        return 0.3
    try:
        return max(0.0, min(1.0, float(raw)))
    except ValueError:
        return 0.0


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
    # Chaos-mode injection: simulate a flaky upstream so the agent's
    # deterministic fallback kicks in. Triggered by LUMEN_CHAOS_MODE env.
    rate = _chaos_rate()
    if rate > 0.0 and random.random() < rate:
        raise OpenRouterError(
            f"[CHAOS] simulated LLM failure (rate={rate}). Fallback engaging."
        )

    base_url, api_key, extra_headers = _gateway_config()

    if not api_key:
        raise OpenRouterError(
            "No LLM gateway configured. Set OPENROUTER_API_KEY (default), or "
            "TRUEFOUNDRY_API_KEY + TRUEFOUNDRY_BASE_URL for the resilient gateway path."
        )

    url = f"{base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        **extra_headers,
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
            raise OpenRouterError(f"LLM gateway {resp.status_code}: {resp.text}")
        data = resp.json()

    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as e:
        raise OpenRouterError(f"Unexpected gateway response: {data}") from e


async def chat_json(system: str, user: str, **kwargs) -> dict:
    """Chat and parse JSON. Tolerates fenced code blocks."""
    raw = await chat(system, user, json_mode=True, **kwargs)
    return _parse_json(raw)


def gateway_status() -> dict[str, Any]:
    """Diagnostic helper — surfaced on /api/health so the demo can prove
    which gateway is live and whether chaos mode is on."""
    base_url, api_key, _ = _gateway_config()
    is_tfy = bool(os.getenv("TRUEFOUNDRY_API_KEY", "").strip())
    return {
        "gateway": "truefoundry" if is_tfy else "openrouter",
        "base_url": base_url,
        "key_configured": bool(api_key),
        "model": settings.openrouter_model,
        "chaos_rate": _chaos_rate(),
    }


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
