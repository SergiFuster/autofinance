"""Background tasks: heavy document ingestion, extraction, categorization, RAG indexing."""
from __future__ import annotations

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.category import Category
from app.models.document import Document
from app.models.expense import Expense
from app.models.task import TaskRecord
from app.services import rag
from app.services.extraction import categorize_expenses, extract_expenses
from app.services.llm import get_client
from app.services.parsing import parse_document
from app.workers.celery_app import celery_app


def _update_task(db, task_id: str, **fields):
    rec = db.execute(select(TaskRecord).where(TaskRecord.task_id == task_id)).scalars().first()
    if rec:
        for k, v in fields.items():
            setattr(rec, k, v)
        db.commit()


@celery_app.task(bind=True, name="ingest_document")
def ingest_document(self, document_id: int) -> dict:
    task_id = self.request.id
    db = SessionLocal()
    try:
        doc = db.get(Document, document_id)
        if not doc:
            return {"ok": False, "error": "documento no encontrado"}

        _update_task(db, task_id, status="running", message="Leyendo documento…", progress=5)
        doc.status = "processing"
        doc.task_id = task_id
        db.commit()

        client = get_client(db)

        # 1) parse
        text = parse_document(doc.filename, doc.original_name)
        _update_task(db, task_id, message="Extrayendo gastos con el LLM…", progress=25)

        # 2) extract
        raw_expenses = extract_expenses(client, text)
        if not raw_expenses:
            doc.status = "done"
            doc.num_expenses = 0
            db.commit()
            _update_task(
                db, task_id, status="success", progress=100,
                message="No se detectaron gastos en el documento.",
            )
            return {"ok": True, "expenses": 0}

        # 3) categories
        categories = db.execute(select(Category)).scalars().all()
        cat_names = [c.name for c in categories]
        cat_by_name = {c.name.lower(): c for c in categories}

        _update_task(
            db, task_id, message=f"Categorizando {len(raw_expenses)} gastos…",
            progress=55, total=len(raw_expenses),
        )
        assignments = categorize_expenses(client, raw_expenses, cat_names)

        # 4) persist (track resolved category name per expense for later indexing)
        created: list[tuple[Expense, str]] = []
        for exp, assign in zip(raw_expenses, assignments):
            cat = cat_by_name.get((assign.get("category") or "").lower())
            e = Expense(
                document_id=doc.id,
                date=exp["date"],
                description=exp["description"],
                merchant=exp["merchant"],
                amount=exp["amount"],
                currency=exp["currency"],
                category_id=cat.id if cat else None,
                category_confidence=assign.get("confidence", 0.0),
                raw=str(exp),
            )
            db.add(e)
            created.append((e, cat.name if cat else "Sin categoría"))
        doc.status = "done"
        doc.num_expenses = len(created)
        db.commit()

        # 5) RAG indexing (best-effort)
        _update_task(db, task_id, message="Indexando en el buscador semántico…", progress=85)
        try:
            items = [
                {
                    "id": f"expense-{e.id}",
                    "text": f"Gasto de {e.amount} {e.currency} en {e.merchant or 'desconocido'}. "
                            f"{e.description}. Categoría: {cat_name}. Fecha: {e.date}.",
                    "payload": {"type": "expense", "expense_id": e.id, "amount": e.amount,
                                "merchant": e.merchant, "category": cat_name,
                                "date": str(e.date) if e.date else None},
                }
                for e, cat_name in created
            ]
            rag.index_texts(client, items)
        except Exception:
            pass

        _update_task(
            db, task_id, status="success", progress=100,
            message=f"Listo: {len(created)} gastos importados.",
        )
        return {"ok": True, "expenses": len(created)}
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        doc = db.get(Document, document_id)
        if doc:
            doc.status = "failed"
            doc.error = str(exc)[:1000]
            db.commit()
        _update_task(db, task_id, status="failure", error=str(exc)[:1000], message="Error en la ingesta")
        return {"ok": False, "error": str(exc)}
    finally:
        db.close()
