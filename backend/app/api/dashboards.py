from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.dashboard import Dashboard
from app.schemas import (
    DashboardCreate,
    DashboardData,
    DashboardGenerate,
    DashboardOut,
    DashboardUpdate,
)
from app.services.aggregation import run_spec
from app.services.dashboards import generate_dashboard_spec
from app.services.llm import get_client

router = APIRouter()


@router.get("", response_model=list[DashboardOut])
def list_dashboards(db: Session = Depends(get_db)):
    rows = db.execute(select(Dashboard).order_by(Dashboard.created_at.desc())).scalars().all()
    return [DashboardOut.model_validate(d) for d in rows]


@router.post("", response_model=DashboardOut, status_code=201)
def create_dashboard(payload: DashboardCreate, db: Session = Depends(get_db)):
    dash = Dashboard(**payload.model_dump(), created_by="user")
    db.add(dash)
    db.commit()
    db.refresh(dash)
    return DashboardOut.model_validate(dash)


@router.post("/generate", response_model=DashboardOut)
def generate_dashboard(payload: DashboardGenerate, db: Session = Depends(get_db)):
    client = get_client(db)
    try:
        spec_bundle = generate_dashboard_spec(client, db, payload.prompt)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(400, f"No se pudo generar el gráfico: {exc}")
    dash = Dashboard(
        name=spec_bundle["name"],
        description=spec_bundle["description"],
        chart_type=spec_bundle["chart_type"],
        spec=spec_bundle["spec"],
        created_by="ai",
    )
    if payload.save:
        db.add(dash)
        db.commit()
        db.refresh(dash)
    return DashboardOut.model_validate(dash)


@router.patch("/{dashboard_id}", response_model=DashboardOut)
def update_dashboard(dashboard_id: int, payload: DashboardUpdate, db: Session = Depends(get_db)):
    dash = db.get(Dashboard, dashboard_id)
    if not dash:
        raise HTTPException(404, "Gráfico no encontrado")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(dash, k, v)
    db.commit()
    db.refresh(dash)
    return DashboardOut.model_validate(dash)


@router.delete("/{dashboard_id}", status_code=204)
def delete_dashboard(dashboard_id: int, db: Session = Depends(get_db)):
    dash = db.get(Dashboard, dashboard_id)
    if not dash:
        raise HTTPException(404, "Gráfico no encontrado")
    db.delete(dash)
    db.commit()


@router.get("/{dashboard_id}/data", response_model=DashboardData)
def dashboard_data(dashboard_id: int, db: Session = Depends(get_db)):
    dash = db.get(Dashboard, dashboard_id)
    if not dash:
        raise HTTPException(404, "Gráfico no encontrado")
    return run_spec(db, dash.spec)


@router.post("/preview", response_model=DashboardData)
def preview_spec(payload: DashboardCreate, db: Session = Depends(get_db)):
    return run_spec(db, payload.spec)
