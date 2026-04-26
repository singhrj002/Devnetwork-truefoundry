"""Shared agent helpers.

Each agent is a pure async function that takes a context dict and returns
a structured dict. The orchestrator composes them and emits AgentEvents.
"""
from dataclasses import dataclass
from typing import Any, Callable, Awaitable
import time


@dataclass
class AgentResult:
    agent: str
    output: dict
    duration_ms: int


async def run_agent(name: str, fn: Callable[..., Awaitable[dict]], *args, **kwargs) -> AgentResult:
    start = time.perf_counter()
    output = await fn(*args, **kwargs)
    elapsed = int((time.perf_counter() - start) * 1000)
    return AgentResult(agent=name, output=output, duration_ms=elapsed)
