from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.view import View, ViewItem
from app.schemas import ViewCreate, ViewOut, ViewUpdate

router = APIRouter()


def _apply_items(db: Session, view: View, items):
    view.items.clear()
    db.flush()
    for pos, item in enumerate(items):
        view.items.append(
            ViewItem(dashboard_id=item.dashboard_id, position=pos, width=item.width)
        )


@router.get("", response_model=list[ViewOut])
def list_views(db: Session = Depends(get_db)):
    rows = db.execute(select(View).order_by(View.position, View.id)).scalars().all()
    return [ViewOut.model_validate(v) for v in rows]


@router.get("/{view_id}", response_model=ViewOut)
def get_view(view_id: int, db: Session = Depends(get_db)):
    view = db.get(View, view_id)
    if not view:
        raise HTTPException(404, "Vista no encontrada")
    return ViewOut.model_validate(view)


@router.post("", response_model=ViewOut, status_code=201)
def create_view(payload: ViewCreate, db: Session = Depends(get_db)):
    max_pos = db.execute(select(func.coalesce(func.max(View.position), 0))).scalar() or 0
    view = View(name=payload.name, position=max_pos + 1)
    db.add(view)
    db.flush()
    _apply_items(db, view, payload.items)
    db.commit()
    db.refresh(view)
    return ViewOut.model_validate(view)


@router.patch("/{view_id}", response_model=ViewOut)
def update_view(view_id: int, payload: ViewUpdate, db: Session = Depends(get_db)):
    view = db.get(View, view_id)
    if not view:
        raise HTTPException(404, "Vista no encontrada")
    if payload.name is not None:
        view.name = payload.name
    if payload.items is not None:
        _apply_items(db, view, payload.items)
    db.commit()
    db.refresh(view)
    return ViewOut.model_validate(view)


@router.delete("/{view_id}", status_code=204)
def delete_view(view_id: int, db: Session = Depends(get_db)):
    view = db.get(View, view_id)
    if not view:
        raise HTTPException(404, "Vista no encontrada")
    db.delete(view)
    db.commit()
