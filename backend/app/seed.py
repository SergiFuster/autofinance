"""Seed default categories, a default Ollama provider and a few ready-made dashboards."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.category import Category
from app.models.dashboard import Dashboard
from app.models.provider import LLMProvider

DEFAULT_CATEGORIES = [
    ("Alimentación", "#22c55e", "utensils"),
    ("Restaurantes", "#f97316", "coffee"),
    ("Transporte", "#3b82f6", "car"),
    ("Vivienda", "#8b5cf6", "home"),
    ("Suministros", "#06b6d4", "zap"),
    ("Ocio", "#ec4899", "music"),
    ("Salud", "#ef4444", "heart"),
    ("Compras", "#eab308", "shopping-bag"),
    ("Viajes", "#14b8a6", "plane"),
    ("Suscripciones", "#a855f7", "repeat"),
    ("Educación", "#0ea5e9", "book"),
    ("Otros", "#94a3b8", "tag"),
]

DEFAULT_DASHBOARDS = [
    {
        "name": "Gasto por categoría",
        "description": "Distribución del gasto total entre categorías",
        "chart_type": "donut",
        "spec": {"metric": "sum", "group_by": "category", "limit": 12, "sort": "value_desc"},
    },
    {
        "name": "Evolución mensual",
        "description": "Gasto total mes a mes",
        "chart_type": "area",
        "spec": {"metric": "sum", "group_by": "month"},
    },
    {
        "name": "Top comercios",
        "description": "Los comercios donde más gastas",
        "chart_type": "bar",
        "spec": {"metric": "sum", "group_by": "merchant", "limit": 8, "sort": "value_desc"},
    },
    {
        "name": "Gasto total",
        "description": "Suma de todos tus gastos registrados",
        "chart_type": "number",
        "spec": {"metric": "sum", "group_by": "none"},
    },
]


def seed_defaults(db: Session) -> None:
    if db.execute(select(Category)).scalars().first() is None:
        for name, color, icon in DEFAULT_CATEGORIES:
            db.add(Category(name=name, color=color, icon=icon))
        db.commit()

    if db.execute(select(LLMProvider)).scalars().first() is None:
        db.add(LLMProvider(
            name="Ollama local",
            provider_type="ollama",
            base_url=settings.default_ollama_base_url,
            chat_model=settings.default_chat_model,
            embedding_model=settings.default_embedding_model,
            is_active=True,
        ))
        db.commit()

    if db.execute(select(Dashboard)).scalars().first() is None:
        for d in DEFAULT_DASHBOARDS:
            db.add(Dashboard(created_by="system", **d))
        db.commit()
