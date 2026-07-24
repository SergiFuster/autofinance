"""Turn a natural-language request into a validated dashboard spec via the LLM."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.services.aggregation import GROUP_BY_OPTIONS, METRIC_OPTIONS
from app.services.llm import LLMClient

CHART_TYPES = ["bar", "line", "area", "pie", "donut", "number", "table"]

SPEC_SYSTEM = f"""Eres un generador de visualizaciones para una app de gastos personales.
El usuario describe en lenguaje natural el gráfico que quiere y tú devuelves ÚNICAMENTE un objeto JSON
con esta forma exacta:
{{
  "name": "título corto del gráfico",
  "description": "descripción de una línea",
  "chart_type": uno de {CHART_TYPES},
  "spec": {{
    "metric": uno de {METRIC_OPTIONS},
    "group_by": uno de {GROUP_BY_OPTIONS},
    "filters": {{
      "date_from": "YYYY-MM-DD" opcional,
      "date_to": "YYYY-MM-DD" opcional,
      "categories": [lista de nombres de categoría] opcional,
      "merchant": "texto" opcional,
      "min_amount": número opcional,
      "max_amount": número opcional
    }},
    "limit": número (por defecto 10),
    "sort": "value_desc" | "value_asc" | "label_asc"
  }}
}}
Reglas:
- Para "gasto por categoría" usa group_by=category y chart_type pie o donut o bar.
- Para evolución temporal usa group_by=month (o week/day/year) y chart_type line o area.
- Para "top comercios" usa group_by=merchant y chart_type bar.
- Para un único número (KPI) usa group_by=none y chart_type number.
- No inventes categorías que no estén en la lista proporcionada.
Devuelve SOLO el JSON."""


def generate_dashboard_spec(client: LLMClient, db: Session, prompt: str) -> dict:
    categories = db.execute(select(Category.name)).scalars().all()
    user = (
        f"Categorías existentes: {', '.join(categories) or 'ninguna'}\n\n"
        f"Petición del usuario: {prompt}"
    )
    data = client.chat_json([{"role": "user", "content": user}], system=SPEC_SYSTEM)
    if not isinstance(data, dict):
        raise ValueError("El modelo no devolvió un objeto válido")
    return _sanitize(data, prompt)


def _sanitize(data: dict, prompt: str) -> dict:
    chart_type = data.get("chart_type", "bar")
    if chart_type not in CHART_TYPES:
        chart_type = "bar"
    spec = data.get("spec", {}) or {}
    if spec.get("metric") not in METRIC_OPTIONS:
        spec["metric"] = "sum"
    if spec.get("group_by") not in GROUP_BY_OPTIONS:
        spec["group_by"] = "category"
    spec.setdefault("filters", {})
    spec.setdefault("limit", 10)
    spec.setdefault("sort", "value_desc")
    return {
        "name": str(data.get("name") or prompt[:60] or "Nuevo gráfico")[:200],
        "description": str(data.get("description", ""))[:500],
        "chart_type": chart_type,
        "spec": spec,
    }
