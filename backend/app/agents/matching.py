"""Candidate Matching Agent.

Given a structured role and a pool of mapped youth, score each candidate
on a "direct match" and "bridge match" (after a short bridge program).
This agent uses deterministic scoring with an LLM only for the rationale —
that keeps the matching reproducible while still feeling human.

Scoring uses token-level overlap (3+ char words) rather than full-string
equality, so a youth skill like "Customer handling" can satisfy a role
must-have like "Customer service" or "Customer-facing experience". We also
fold the youth's evidence text, formal labels, invisible-skill translations
and summary into the matching corpus — that's where the real signal lives.
"""
import re
from typing import Iterable
from ..services.openrouter import chat_json


_TOKEN_RE = re.compile(r"[a-z0-9]{3,}")


def _tokens(text: str) -> set[str]:
    if not isinstance(text, str):
        return set()
    return set(_TOKEN_RE.findall(text.lower()))


def _normalise(s: str) -> str:
    return s.strip().lower()


def _skill_phrase(item) -> str:
    """Extract a single human-readable phrase from a list item, whether it's
    a plain string or a dict with skill/name/formal_label keys."""
    if isinstance(item, str):
        return item
    if isinstance(item, dict):
        for k in ("skill", "formal", "formal_label", "name"):
            v = item.get(k)
            if isinstance(v, str) and v.strip():
                return v
            if isinstance(v, list) and v:
                return ", ".join(x for x in v if isinstance(x, str))
    return ""


def _phrase_token_sets(items: Iterable) -> list[set[str]]:
    out: list[set[str]] = []
    for it in items or []:
        ph = _skill_phrase(it)
        toks = _tokens(ph)
        if toks:
            out.append(toks)
    return out


def _youth_corpus(youth_skill_dna: dict) -> set[str]:
    """All meaningful tokens from a youth's skill DNA: skill names, formal
    labels, evidence sentences, invisible-skill translations, and the
    high-level summary."""
    out: set[str] = set()
    if not isinstance(youth_skill_dna, dict):
        return out
    for s in youth_skill_dna.get("detected") or []:
        if isinstance(s, dict):
            for k in ("skill", "formal_label", "evidence"):
                out |= _tokens(s.get(k, ""))
    for tr in youth_skill_dna.get("invisible_translation") or []:
        if isinstance(tr, dict):
            for f in tr.get("formal", []) or []:
                if isinstance(f, str):
                    out |= _tokens(f)
            for k in ("informal", "business_value"):
                out |= _tokens(tr.get(k, ""))
    out |= _tokens(youth_skill_dna.get("summary", ""))
    # Drop very common stopwordy tokens that pollute matching.
    out -= {"the", "and", "for", "with", "this", "that", "from", "have", "are", "was", "you", "all", "any", "day", "her", "him", "she", "his", "their", "our"}
    return out


def score_candidate(role_must: list, role_trainable: list, youth_skill_dna: dict) -> dict:
    must_phrases = [_skill_phrase(it) for it in (role_must or [])]
    must_phrases = [p for p in must_phrases if p]
    must_tokensets = _phrase_token_sets(role_must)

    trainable_corpus: set[str] = set()
    for tt in _phrase_token_sets(role_trainable):
        trainable_corpus |= tt

    youth_corpus = _youth_corpus(youth_skill_dna or {})

    if not must_tokensets:
        return {"direct_match": 0.0, "bridge_match": 0.0, "missing_skills": [], "bridge_days": 7}

    direct_hit: list[str] = []
    bridge_hit: list[str] = []
    missing: list[str] = []

    for phrase, ts in zip(must_phrases, must_tokensets):
        if ts & youth_corpus:
            direct_hit.append(phrase)
        elif ts & trainable_corpus:
            bridge_hit.append(phrase)
            missing.append(phrase)
        else:
            missing.append(phrase)

    n = len(must_tokensets)
    direct = len(direct_hit) / n
    bridge_match = (len(direct_hit) + len(bridge_hit)) / n
    bridge_days = max(7, len(missing) * 5)
    return {
        "direct_match": round(direct, 2),
        "bridge_match": round(bridge_match, 2),
        "missing_skills": missing,
        "bridge_days": bridge_days,
    }


SYSTEM = """You are the Match Rationale Agent. In one sentence, plainly explain why a young person is a good match (or could be after a short bridge) for a given role. Be specific and warm. Return JSON only: {"why": "..."}"""


async def explain(role_title: str, youth_name: str, scoring: dict, youth_skill_dna: dict) -> str:
    payload = {
        "role_title": role_title,
        "youth_name": youth_name,
        "scoring": scoring,
        "top_skills": [s.get("skill") for s in (youth_skill_dna.get("detected") or [])][:5],
    }
    user = f"Match data:\n{payload}\n\nReturn JSON: {{\"why\": \"...\"}}"
    out = await chat_json(SYSTEM, user, temperature=0.4, max_tokens=200)
    return out.get("why", "")
