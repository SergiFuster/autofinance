from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.chat import ChatMessage, ChatSession
from app.schemas import ChatMessageOut, ChatRequest, ChatResponse, ChatSessionOut
from app.services.chat import answer
from app.services.llm import get_client

router = APIRouter()


@router.get("/sessions", response_model=list[ChatSessionOut])
def list_sessions(db: Session = Depends(get_db)):
    rows = db.execute(select(ChatSession).order_by(ChatSession.created_at.desc())).scalars().all()
    return [ChatSessionOut.model_validate(s) for s in rows]


@router.get("/sessions/{session_id}", response_model=list[ChatMessageOut])
def session_messages(session_id: int, db: Session = Depends(get_db)):
    sess = db.get(ChatSession, session_id)
    if not sess:
        raise HTTPException(404, "Conversación no encontrada")
    return [ChatMessageOut.model_validate(m) for m in sess.messages]


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, db: Session = Depends(get_db)):
    sess = db.get(ChatSession, session_id)
    if not sess:
        raise HTTPException(404, "Conversación no encontrada")
    db.delete(sess)
    db.commit()


@router.post("", response_model=ChatResponse)
def send_message(payload: ChatRequest, db: Session = Depends(get_db)):
    if payload.session_id:
        session = db.get(ChatSession, payload.session_id)
        if not session:
            raise HTTPException(404, "Conversación no encontrada")
    else:
        session = ChatSession(title=payload.message[:60])
        db.add(session)
        db.commit()
        db.refresh(session)

    history = [{"role": m.role, "content": m.content} for m in session.messages][-8:]

    db.add(ChatMessage(session_id=session.id, role="user", content=payload.message))
    db.commit()

    client = get_client(db)
    try:
        result = answer(db, client, payload.message, history)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(400, f"Error al consultar el modelo: {exc}")

    db.add(ChatMessage(session_id=session.id, role="assistant",
                       content=result["answer"], sources=result["sources"]))
    db.commit()
    return ChatResponse(session_id=session.id, answer=result["answer"], sources=result["sources"])
