from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.category import Category
from app.models.expense import Expense
from app.schemas import CategoryCreate, CategoryOut, CategoryUpdate

router = APIRouter()


def _serialize(db: Session, cat: Category) -> CategoryOut:
    count, total = db.execute(
        select(func.count(Expense.id), func.coalesce(func.sum(Expense.amount), 0.0)).where(
            Expense.category_id == cat.id
        )
    ).one()
    out = CategoryOut.model_validate(cat)
    out.expense_count = count
    out.total_amount = round(float(total), 2)
    return out


@router.get("", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    cats = db.execute(select(Category).order_by(Category.name)).scalars().all()
    return [_serialize(db, c) for c in cats]


@router.post("", response_model=CategoryOut, status_code=201)
def create_category(payload: CategoryCreate, db: Session = Depends(get_db)):
    exists = db.execute(
        select(Category).where(func.lower(Category.name) == payload.name.lower())
    ).scalars().first()
    if exists:
        raise HTTPException(409, "Ya existe una categoría con ese nombre")
    cat = Category(**payload.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return _serialize(db, cat)


@router.patch("/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, payload: CategoryUpdate, db: Session = Depends(get_db)):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(404, "Categoría no encontrada")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return _serialize(db, cat)


@router.delete("/{category_id}", status_code=204)
def delete_category(category_id: int, db: Session = Depends(get_db)):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(404, "Categoría no encontrada")
    db.delete(cat)
    db.commit()
