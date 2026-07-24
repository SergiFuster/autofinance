from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.expense import Expense
from app.schemas import ExpenseOut, ExpenseUpdate

router = APIRouter()


@router.get("", response_model=dict)
def list_expenses(
    db: Session = Depends(get_db),
    category_id: int | None = None,
    search: str | None = None,
    limit: int = Query(100, le=500),
    offset: int = 0,
):
    stmt = select(Expense)
    count_stmt = select(func.count(Expense.id))
    if category_id is not None:
        stmt = stmt.where(Expense.category_id == category_id)
        count_stmt = count_stmt.where(Expense.category_id == category_id)
    if search:
        like = f"%{search}%"
        cond = Expense.description.ilike(like) | Expense.merchant.ilike(like)
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)
    total = db.execute(count_stmt).scalar() or 0
    stmt = stmt.order_by(Expense.date.desc().nullslast(), Expense.id.desc()).limit(limit).offset(offset)
    rows = db.execute(stmt).scalars().all()
    return {"total": total, "items": [ExpenseOut.model_validate(r).model_dump() for r in rows]}


@router.patch("/{expense_id}", response_model=ExpenseOut)
def update_expense(expense_id: int, payload: ExpenseUpdate, db: Session = Depends(get_db)):
    exp = db.get(Expense, expense_id)
    if not exp:
        raise HTTPException(404, "Gasto no encontrado")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(exp, k, v)
    db.commit()
    db.refresh(exp)
    return ExpenseOut.model_validate(exp)


@router.delete("/{expense_id}", status_code=204)
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    exp = db.get(Expense, expense_id)
    if not exp:
        raise HTTPException(404, "Gasto no encontrado")
    db.delete(exp)
    db.commit()
