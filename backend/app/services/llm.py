"""Unified LLM client supporting Ollama (primary), OpenAI-compatible and Anthropic."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.provider import LLMProvider

DEFAULT_TIMEOUT = 120.0


@dataclass
class ProviderConfig:
    provider_type: str
    base_url: str
    api_key: str
    chat_model: str
    embedding_model: str
    temperature: float = 0.2


def _normalize_base_url(provider_type: str, base_url: str) -> str:
    base_url = (base_url or "").rstrip("/")
    if base_url:
        return base_url
    if provider_type == "ollama":
        return settings.default_ollama_base_url
    if provider_type == "openai":
        return "https://api.openai.com/v1"
    if provider_type == "anthropic":
        return "https://api.anthropic.com"
    return base_url


def get_active_config(db: Session) -> ProviderConfig:
    prov = db.execute(
        select(LLMProvider).where(LLMProvider.is_active.is_(True))
    ).scalars().first()
    if prov is None:
        prov = db.execute(select(LLMProvider)).scalars().first()
    if prov is None:
        # Fall back to env defaults (fresh install, no provider yet).
        return ProviderConfig(
            provider_type=settings.default_llm_provider,
            base_url=_normalize_base_url(settings.default_llm_provider, ""),
            api_key="",
            chat_model=settings.default_chat_model,
            embedding_model=settings.default_embedding_model,
        )
    return ProviderConfig(
        provider_type=prov.provider_type,
        base_url=_normalize_base_url(prov.provider_type, prov.base_url),
        api_key=prov.api_key or "",
        chat_model=prov.chat_model or settings.default_chat_model,
        embedding_model=prov.embedding_model or settings.default_embedding_model,
        temperature=prov.temperature,
    )


class LLMError(RuntimeError):
    pass


class LLMClient:
    def __init__(self, config: ProviderConfig):
        self.config = config

    # ------------------------------------------------------------------ chat
    def chat(self, messages: list[dict], system: str | None = None, temperature: float | None = None) -> str:
        temp = self.config.temperature if temperature is None else temperature
        pt = self.config.provider_type
        if pt == "ollama":
            return self._ollama_chat(messages, system, temp)
        if pt == "anthropic":
            return self._anthropic_chat(messages, system, temp)
        # openai + openai_compatible
        return self._openai_chat(messages, system, temp)

    def chat_json(self, messages: list[dict], system: str | None = None) -> dict | list:
        raw = self.chat(messages, system=system, temperature=0.0)
        return extract_json(raw)

    def _ollama_chat(self, messages, system, temp) -> str:
        msgs = ([{"role": "system", "content": system}] if system else []) + messages
        url = f"{self.config.base_url}/api/chat"
        payload = {
            "model": self.config.chat_model,
            "messages": msgs,
            "stream": False,
            "options": {"temperature": temp},
        }
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as c:
            r = c.post(url, json=payload)
            r.raise_for_status()
            data = r.json()
        return data.get("message", {}).get("content", "")

    def _openai_chat(self, messages, system, temp) -> str:
        msgs = ([{"role": "system", "content": system}] if system else []) + messages
        url = f"{self.config.base_url}/chat/completions"
        headers = {"Authorization": f"Bearer {self.config.api_key}"}
        payload = {"model": self.config.chat_model, "messages": msgs, "temperature": temp}
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as c:
            r = c.post(url, json=payload, headers=headers)
            r.raise_for_status()
            data = r.json()
        return data["choices"][0]["message"]["content"]

    def _anthropic_chat(self, messages, system, temp) -> str:
        url = f"{self.config.base_url}/v1/messages"
        headers = {
            "x-api-key": self.config.api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
        payload = {
            "model": self.config.chat_model,
            "max_tokens": 4096,
            "temperature": temp,
            "messages": messages,
        }
        if system:
            payload["system"] = system
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as c:
            r = c.post(url, json=payload, headers=headers)
            r.raise_for_status()
            data = r.json()
        parts = [b.get("text", "") for b in data.get("content", []) if b.get("type") == "text"]
        return "".join(parts)

    # ------------------------------------------------------------- embeddings
    def embed(self, texts: list[str]) -> list[list[float]]:
        pt = self.config.provider_type
        if pt == "ollama":
            return [self._ollama_embed(t) for t in texts]
        if pt in ("openai", "openai_compatible"):
            return self._openai_embed(texts)
        raise LLMError(f"El proveedor '{pt}' no soporta embeddings. Usa Ollama u OpenAI para el RAG.")

    def _ollama_embed(self, text: str) -> list[float]:
        url = f"{self.config.base_url}/api/embeddings"
        payload = {"model": self.config.embedding_model, "prompt": text}
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as c:
            r = c.post(url, json=payload)
            r.raise_for_status()
            return r.json().get("embedding", [])

    def _openai_embed(self, texts: list[str]) -> list[list[float]]:
        url = f"{self.config.base_url}/embeddings"
        headers = {"Authorization": f"Bearer {self.config.api_key}"}
        payload = {"model": self.config.embedding_model, "input": texts}
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as c:
            r = c.post(url, json=payload, headers=headers)
            r.raise_for_status()
            data = r.json()
        return [item["embedding"] for item in data["data"]]

    # ------------------------------------------------------------------ misc
    def list_models(self) -> list[str]:
        pt = self.config.provider_type
        try:
            if pt == "ollama":
                with httpx.Client(timeout=15.0) as c:
                    r = c.get(f"{self.config.base_url}/api/tags")
                    r.raise_for_status()
                    return sorted(m["name"] for m in r.json().get("models", []))
            if pt in ("openai", "openai_compatible"):
                headers = {"Authorization": f"Bearer {self.config.api_key}"}
                with httpx.Client(timeout=15.0) as c:
                    r = c.get(f"{self.config.base_url}/models", headers=headers)
                    r.raise_for_status()
                    return sorted(m["id"] for m in r.json().get("data", []))
        except Exception:
            return []
        return []

    def test_connection(self) -> dict:
        try:
            reply = self.chat([{"role": "user", "content": "Responde solo: OK"}], temperature=0.0)
            return {"ok": True, "message": reply.strip()[:200]}
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "message": str(exc)[:400]}


def extract_json(text: str) -> dict | list:
    """Best-effort extraction of a JSON object/array from an LLM reply."""
    text = text.strip()
    # strip code fences
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # find first balanced object or array
    for opener, closer in (("{", "}"), ("[", "]")):
        start = text.find(opener)
        end = text.rfind(closer)
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(text[start : end + 1])
            except json.JSONDecodeError:
                continue
    raise LLMError(f"No se pudo extraer JSON de la respuesta del modelo: {text[:200]}")


def get_client(db: Session) -> LLMClient:
    return LLMClient(get_active_config(db))
