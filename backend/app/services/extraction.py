"""LLM-driven extraction of expense line items and category assignment."""
from __future__ import annotations

from datetime import date

from dateutil import parser as dateparser

from app.services.llm import LLMClient

EXTRACTION_SYSTEM = (
    "Eres un asistente experto en finanzas personales. Recibes texto extraído de un documento "
    "(extracto bancario, factura, recibo, hoja de cálculo, etc.) y devuelves ÚNICAMENTE los "
    "movimientos de GASTO como un array JSON. Ignora ingresos, saldos y totales. "
    "Cada elemento debe tener exactamente estos campos: "
    '{"date": "YYYY-MM-DD" o null, "description": string, "merchant": string, '
    '"amount": número positivo, "currency": código ISO como "EUR"}. '
    "Devuelve SOLO el array JSON, sin explicaciones."
)

CATEGORIZE_SYSTEM = (
    "Eres un clasificador de gastos. Recibes una lista de gastos y una lista de categorías "
    "disponibles. Asigna a cada gasto la categoría más adecuada de la lista. "
    "Devuelve ÚNICAMENTE un array JSON donde cada elemento es "
    '{"index": número del gasto, "category": nombre exacto de una categoría de la lista, '
    '"confidence": número entre 0 y 1}. Si ninguna encaja, usa la categoría "Otros" si existe.'
)

CHUNK_SIZE = 6000


def _chunk_text(text: str, size: int = CHUNK_SIZE) -> list[str]:
    lines = text.splitlines()
    chunks: list[str] = []
    buf: list[str] = []
    length = 0
    for line in lines:
        if length + len(line) > size and buf:
            chunks.append("\n".join(buf))
            buf, length = [], 0
        buf.append(line)
        length += len(line) + 1
    if buf:
        chunks.append("\n".join(buf))
    return chunks or [text]


def _coerce_date(value) -> date | None:
    if not value:
        return None
    try:
        return dateparser.parse(str(value), dayfirst=True).date()
    except (ValueError, OverflowError, TypeError):
        return None


def _coerce_amount(value) -> float:
    try:
        s = str(value).replace("€", "").replace("$", "").replace(" ", "").strip()
        # handle european decimals: 1.234,56 -> 1234.56
        if "," in s and "." in s:
            s = s.replace(".", "").replace(",", ".")
        elif "," in s:
            s = s.replace(",", ".")
        return abs(round(float(s), 2))
    except (ValueError, TypeError):
        return 0.0


def extract_expenses(client: LLMClient, text: str) -> list[dict]:
    """Return a list of normalized expense dicts extracted from raw text."""
    results: list[dict] = []
    for chunk in _chunk_text(text):
        if not chunk.strip():
            continue
        try:
            data = client.chat_json(
                [{"role": "user", "content": f"Texto del documento:\n\n{chunk}"}],
                system=EXTRACTION_SYSTEM,
            )
        except Exception:
            continue
        if isinstance(data, dict):
            data = data.get("expenses") or data.get("items") or [data]
        if not isinstance(data, list):
            continue
        for item in data:
            if not isinstance(item, dict):
                continue
            amount = _coerce_amount(item.get("amount"))
            if amount <= 0:
                continue
            results.append(
                {
                    "date": _coerce_date(item.get("date")),
                    "description": str(item.get("description", "")).strip()[:2000],
                    "merchant": str(item.get("merchant", "")).strip()[:200],
                    "amount": amount,
                    "currency": (str(item.get("currency", "EUR")).strip() or "EUR")[:8].upper(),
                }
            )
    return results


def categorize_expenses(
    client: LLMClient, expenses: list[dict], categories: list[str]
) -> list[dict]:
    """Assign a category name + confidence to each expense (batched)."""
    if not expenses or not categories:
        return [{"category": None, "confidence": 0.0} for _ in expenses]

    assignments: list[dict] = [{"category": None, "confidence": 0.0} for _ in expenses]
    batch_size = 25
    for start in range(0, len(expenses), batch_size):
        batch = expenses[start : start + batch_size]
        listing = "\n".join(
            f'{i}. {e.get("merchant","")} — {e.get("description","")} ({e.get("amount")} {e.get("currency","EUR")})'
            for i, e in enumerate(batch)
        )
        prompt = (
            f"Categorías disponibles: {', '.join(categories)}\n\n"
            f"Gastos a clasificar (usa el índice indicado):\n{listing}"
        )
        try:
            data = client.chat_json([{"role": "user", "content": prompt}], system=CATEGORIZE_SYSTEM)
        except Exception:
            continue
        if isinstance(data, dict):
            data = data.get("assignments") or data.get("results") or []
        if not isinstance(data, list):
            continue
        valid = {c.lower(): c for c in categories}
        for entry in data:
            if not isinstance(entry, dict):
                continue
            idx = entry.get("index")
            cat = str(entry.get("category", "")).strip()
            if not isinstance(idx, int) or not (0 <= idx < len(batch)):
                continue
            matched = valid.get(cat.lower())
            if matched:
                try:
                    conf = float(entry.get("confidence", 0.5))
                except (ValueError, TypeError):
                    conf = 0.5
                assignments[start + idx] = {"category": matched, "confidence": max(0.0, min(1.0, conf))}
    return assignments
