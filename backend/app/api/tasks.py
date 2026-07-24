from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.task import TaskRecord
from app.schemas import TaskOut

router = APIRouter()


@router.get("", response_model=list[TaskOut])
def list_tasks(db: Session = Depends(get_db), active_only: bool = False, limit: int = 50):
    stmt = select(TaskRecord).order_by(TaskRecord.created_at.desc()).limit(limit)
    if active_only:
        stmt = select(TaskRecord).where(
            TaskRecord.status.in_(["queued", "running"])
        ).order_by(TaskRecord.created_at.desc())
    rows = db.execute(stmt).scalars().all()
    return [TaskOut.model_validate(t) for t in rows]


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: str, db: Session = Depends(get_db)):
    rec = db.execute(select(TaskRecord).where(TaskRecord.task_id == task_id)).scalars().first()
    if not rec:
        raise HTTPException(404, "Tarea no encontrada")
    return TaskOut.model_validate(rec)
