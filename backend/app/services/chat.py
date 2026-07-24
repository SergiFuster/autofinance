"""Assistant that answers questions about expenses (RAG) and about views/dashboards."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.dashboard import Dashboard
from app.models.expense import Expense
from app.models.view import View
from app.services import rag
from app.services.aggregation import run_spec
from app.services.llm import LLMClient

CHAT_SYSTEM = (
    "Eres el asistente de AutoFinance, una app de control de gastos personales. "
    "Respondes en español, de forma clara y concisa. Usas el CONTEXTO proporcionado "
    "(gastos relevantes, estadísticas, y la configuración de vistas y gráficos) para responder. "
    "Si te preguntan por cifras, básate en las estadísticas del contexto. "
    "Si no hay datos suficientes, dilo con honestidad. No inventes gastos."
)


def _build_context(db: Session, llm: LLMClient, question: str) -> tuple[str, list[dict]]:
    parts: list[str] = []
    sources: list[dict] = []

    # Global stats
    total = db.execute(select(func.coalesce(func.sum(Expense.amount), 0.0))).scalar() or 0
    count = db.execute(select(func.count(Expense.id))).scalar() or 0
    parts.append(f"ESTADÍSTICAS GLOBALES: {count} gastos, total {round(float(total), 2)}.")

    by_cat = run_spec(db, {"metric": "sum", "group_by": "category", "limit": 10})
    if by_cat["data"]:
        cat_lines = ", ".join(f'{d["label"]}: {d["value"]}' for d in by_cat["data"])
        parts.append(f"GASTO POR CATEGORÍA: {cat_lines}.")

    by_month = run_spec(db, {"metric": "sum", "group_by": "month"})
    if by_month["data"]:
        m_lines = ", ".join(f'{d["label"]}: {d["value"]}' for d in by_month["data"][-12:])
        parts.append(f"GASTO POR MES: {m_lines}.")

    # Views & dashboards
    views = db.execute(select(View)).scalars().all()
    if views:
        v_lines = []
        for v in views:
            names = [it.dashboard.name for it in v.items if it.dashboard]
            v_lines.append(f'"{v.name}" contiene: {", ".join(names) or "(vacía)"}')
        parts.append("VISTAS: " + "; ".join(v_lines) + ".")

    dashboards = db.execute(select(Dashboard)).scalars().all()
    if dashboards:
        d_lines = [f'"{d.name}" ({d.chart_type})' for d in dashboards]
        parts.append("GRÁFICOS DISPONIBLES: " + ", ".join(d_lines) + ".")

    # Semantic retrieval over indexed expenses/docs
    hits = rag.search(llm, question, top_k=6)
    if hits:
        h_lines = []
        for h in hits:
            text = h.get("text", "")
            h_lines.append(f"- {text}")
            sources.append({"type": h.get("type", "expense"), "text": text[:200],
                            "score": round(h.get("score", 0), 3)})
        parts.append("GASTOS RELEVANTES:\n" + "\n".join(h_lines))

    return "\n\n".join(parts), sources


def answer(db: Session, llm: LLMClient, question: str, history: list[dict] | None = None) -> dict:
    context, sources = _build_context(db, llm, question)
    messages = list(history or [])
    messages.append(
        {"role": "user", "content": f"CONTEXTO:\n{context}\n\nPREGUNTA: {question}"}
    )
    reply = llm.chat(messages, system=CHAT_SYSTEM)
    return {"answer": reply, "sources": sources}
