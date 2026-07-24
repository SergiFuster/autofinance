from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.provider import LLMProvider
from app.schemas import ProviderCreate, ProviderOut, ProviderUpdate
from app.services.llm import LLMClient, ProviderConfig, get_active_config, get_client

router = APIRouter()


def _serialize(prov: LLMProvider) -> ProviderOut:
    out = ProviderOut.model_validate(prov)
    out.has_api_key = bool(prov.api_key)
    return out


@router.get("", response_model=list[ProviderOut])
def list_providers(db: Session = Depends(get_db)):
    rows = db.execute(select(LLMProvider).order_by(LLMProvider.id)).scalars().all()
    return [_serialize(p) for p in rows]


@router.post("", response_model=ProviderOut, status_code=201)
def create_provider(payload: ProviderCreate, db: Session = Depends(get_db)):
    prov = LLMProvider(**payload.model_dump())
    # first provider becomes active by default
    if db.execute(select(LLMProvider)).scalars().first() is None:
        prov.is_active = True
    db.add(prov)
    db.commit()
    db.refresh(prov)
    return _serialize(prov)


@router.patch("/{provider_id}", response_model=ProviderOut)
def update_provider(provider_id: int, payload: ProviderUpdate, db: Session = Depends(get_db)):
    prov = db.get(LLMProvider, provider_id)
    if not prov:
        raise HTTPException(404, "Proveedor no encontrado")
    data = payload.model_dump(exclude_unset=True)
    # allow clearing api key only if explicitly provided; skip empty to keep existing
    if data.get("api_key") == "" and "api_key" in data:
        data.pop("api_key")
    for k, v in data.items():
        setattr(prov, k, v)
    db.commit()
    db.refresh(prov)
    return _serialize(prov)


@router.post("/{provider_id}/activate", response_model=ProviderOut)
def activate_provider(provider_id: int, db: Session = Depends(get_db)):
    prov = db.get(LLMProvider, provider_id)
    if not prov:
        raise HTTPException(404, "Proveedor no encontrado")
    db.execute(update(LLMProvider).values(is_active=False))
    prov.is_active = True
    db.commit()
    db.refresh(prov)
    return _serialize(prov)


@router.delete("/{provider_id}", status_code=204)
def delete_provider(provider_id: int, db: Session = Depends(get_db)):
    prov = db.get(LLMProvider, provider_id)
    if not prov:
        raise HTTPException(404, "Proveedor no encontrado")
    db.delete(prov)
    db.commit()


@router.post("/{provider_id}/test")
def test_provider(provider_id: int, db: Session = Depends(get_db)):
    prov = db.get(LLMProvider, provider_id)
    if not prov:
        raise HTTPException(404, "Proveedor no encontrado")
    from app.services.llm import _normalize_base_url

    cfg = ProviderConfig(
        provider_type=prov.provider_type,
        base_url=_normalize_base_url(prov.provider_type, prov.base_url),
        api_key=prov.api_key,
        chat_model=prov.chat_model,
        embedding_model=prov.embedding_model,
        temperature=prov.temperature,
    )
    return LLMClient(cfg).test_connection()


@router.get("/active/models")
def active_models(db: Session = Depends(get_db)):
    client = get_client(db)
    return {"models": client.list_models()}


@router.post("/{provider_id}/models")
def provider_models(provider_id: int, db: Session = Depends(get_db)):
    prov = db.get(LLMProvider, provider_id)
    if not prov:
        raise HTTPException(404, "Proveedor no encontrado")
    from app.services.llm import _normalize_base_url

    cfg = ProviderConfig(
        provider_type=prov.provider_type,
        base_url=_normalize_base_url(prov.provider_type, prov.base_url),
        api_key=prov.api_key,
        chat_model=prov.chat_model,
        embedding_model=prov.embedding_model,
    )
    return {"models": LLMClient(cfg).list_models()}


@router.get("/active/config")
def active_config(db: Session = Depends(get_db)):
    cfg = get_active_config(db)
    return {
        "provider_type": cfg.provider_type,
        "base_url": cfg.base_url,
        "chat_model": cfg.chat_model,
        "embedding_model": cfg.embedding_model,
    }
