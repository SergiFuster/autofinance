import os
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document
from app.models.task import TaskRecord
from app.schemas import DocumentOut
from app.services.parsing import is_supported
from app.workers.tasks import ingest_document

router = APIRouter()


@router.post("/upload", response_model=list[DocumentOut])
async def upload_documents(files: list[UploadFile] = File(...), db: Session = Depends(get_db)):
    os.makedirs(settings.upload_dir, exist_ok=True)
    created: list[Document] = []
    for upload in files:
        if not is_supported(upload.filename or ""):
            raise HTTPException(400, f"Formato no soportado: {upload.filename}")
        ext = os.path.splitext(upload.filename)[1].lower()
        stored = os.path.join(settings.upload_dir, f"{uuid.uuid4().hex}{ext}")
        content = await upload.read()
        if len(content) > settings.max_upload_mb * 1024 * 1024:
            raise HTTPException(400, f"Archivo demasiado grande: {upload.filename}")
        with open(stored, "wb") as f:
            f.write(content)

        doc = Document(
            filename=stored,
            original_name=upload.filename,
            content_type=upload.content_type or "",
            size=len(content),
            status="pending",
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        async_result = ingest_document.delay(doc.id)
        doc.task_id = async_result.id
        db.add(TaskRecord(task_id=async_result.id, kind="ingest_document",
                          status="queued", ref_id=doc.id,
                          message=f"En cola: {upload.filename}"))
        db.commit()
        db.refresh(doc)
        created.append(doc)
    return [DocumentOut.model_validate(d) for d in created]


@router.get("", response_model=list[DocumentOut])
def list_documents(db: Session = Depends(get_db)):
    rows = db.execute(select(Document).order_by(Document.created_at.desc())).scalars().all()
    return [DocumentOut.model_validate(d) for d in rows]


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(404, "Documento no encontrado")
    if doc.filename and os.path.exists(doc.filename):
        try:
            os.remove(doc.filename)
        except OSError:
            pass
    db.delete(doc)
    db.commit()
