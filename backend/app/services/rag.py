"""Retrieval-Augmented Generation over expenses and documents, backed by Qdrant."""
from __future__ import annotations

import uuid

from qdrant_client import QdrantClient
from qdrant_client.http import models as qm

from app.core.config import settings
from app.services.llm import LLMClient

_client: QdrantClient | None = None


def get_qdrant() -> QdrantClient:
    global _client
    if _client is None:
        _client = QdrantClient(url=settings.qdrant_url, timeout=30)
    return _client


def _ensure_collection(dim: int) -> None:
    client = get_qdrant()
    name = settings.qdrant_collection
    try:
        info = client.get_collection(name)
        current = info.config.params.vectors.size  # type: ignore[union-attr]
        if current == dim:
            return
    except Exception:
        pass
    client.recreate_collection(
        collection_name=name,
        vectors_config=qm.VectorParams(size=dim, distance=qm.Distance.COSINE),
    )


def index_texts(llm: LLMClient, items: list[dict]) -> int:
    """items: [{id?, text, payload}]. Returns number indexed."""
    texts = [it["text"] for it in items if it.get("text")]
    if not texts:
        return 0
    vectors = llm.embed(texts)
    if not vectors or not vectors[0]:
        return 0
    _ensure_collection(len(vectors[0]))
    points = []
    for it, vec in zip([i for i in items if i.get("text")], vectors):
        pid = it.get("id") or str(uuid.uuid4())
        payload = dict(it.get("payload", {}))
        payload["text"] = it["text"]
        points.append(qm.PointStruct(id=pid, vector=vec, payload=payload))
    get_qdrant().upsert(collection_name=settings.qdrant_collection, points=points)
    return len(points)


def search(llm: LLMClient, query: str, top_k: int = 6) -> list[dict]:
    vectors = llm.embed([query])
    if not vectors or not vectors[0]:
        return []
    try:
        hits = get_qdrant().search(
            collection_name=settings.qdrant_collection,
            query_vector=vectors[0],
            limit=top_k,
            with_payload=True,
        )
    except Exception:
        return []
    return [{"score": h.score, **(h.payload or {})} for h in hits]


def clear_collection() -> None:
    try:
        get_qdrant().delete_collection(settings.qdrant_collection)
    except Exception:
        pass
