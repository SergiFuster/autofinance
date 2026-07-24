from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.category import Category
from app.models.document import Document
from app.models.expense import Expense
from app.services.aggregation import run_spec

router = APIRouter()


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    total = db.execute(select(func.coalesce(func.sum(Expense.amount), 0.0))).scalar() or 0
    count = db.execute(select(func.count(Expense.id))).scalar() or 0
    n_categories = db.execute(select(func.count(Category.id))).scalar() or 0
    n_documents = db.execute(select(func.count(Document.id))).scalar() or 0
    avg = round(float(total) / count, 2) if count else 0.0

    # current month total
    today = date.today()
    month_total = db.execute(
        select(func.coalesce(func.sum(Expense.amount), 0.0)).where(
            Expense.date >= today.replace(day=1)
        )
    ).scalar() or 0

    by_category = run_spec(db, {"metric": "sum", "group_by": "category", "limit": 8})
    by_month = run_spec(db, {"metric": "sum", "group_by": "month"})
    top_merchants = run_spec(db, {"metric": "sum", "group_by": "merchant", "limit": 6})

    return {
        "total_amount": round(float(total), 2),
        "expense_count": count,
        "category_count": n_categories,
        "document_count": n_documents,
        "avg_amount": avg,
        "month_total": round(float(month_total), 2),
        "by_category": by_category["data"],
        "by_month": by_month["data"],
        "top_merchants": top_merchants["data"],
    }
