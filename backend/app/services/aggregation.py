"""Execute declarative dashboard specs against the expenses table."""
from __future__ import annotations

from datetime import date

from dateutil import parser as dateparser
from sqlalchemy import Float, and_, cast, func, select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.expense import Expense

GROUP_BY_OPTIONS = ["category", "month", "week", "day", "year", "merchant", "currency", "none"]
METRIC_OPTIONS = ["sum", "count", "avg"]


def _period_label(group_by: str):
    fmt = {
        "month": "YYYY-MM",
        "week": "IYYY-\"W\"IW",
        "day": "YYYY-MM-DD",
        "year": "YYYY",
    }.get(group_by)
    return func.to_char(Expense.date, fmt)


def _parse_date(value) -> date | None:
    if not value:
        return None
    try:
        return dateparser.parse(str(value), dayfirst=True).date()
    except (ValueError, TypeError, OverflowError):
        return None


def _apply_filters(stmt, filters: dict, db: Session):
    conds = []
    date_from = _parse_date(filters.get("date_from"))
    date_to = _parse_date(filters.get("date_to"))
    if date_from:
        conds.append(Expense.date >= date_from)
    if date_to:
        conds.append(Expense.date <= date_to)
    if filters.get("min_amount") is not None:
        conds.append(Expense.amount >= float(filters["min_amount"]))
    if filters.get("max_amount") is not None:
        conds.append(Expense.amount <= float(filters["max_amount"]))
    if filters.get("merchant"):
        conds.append(Expense.merchant.ilike(f"%{filters['merchant']}%"))
    if filters.get("currency"):
        conds.append(Expense.currency == str(filters["currency"]).upper())
    cat_ids = list(filters.get("category_ids") or [])
    names = filters.get("categories") or []
    if names:
        rows = db.execute(
            select(Category.id).where(func.lower(Category.name).in_([n.lower() for n in names]))
        ).scalars().all()
        cat_ids.extend(rows)
    if cat_ids:
        conds.append(Expense.category_id.in_(cat_ids))
    if conds:
        stmt = stmt.where(and_(*conds))
    return stmt


def _metric_column(metric: str):
    if metric == "count":
        return func.count(Expense.id)
    if metric == "avg":
        return func.avg(cast(Expense.amount, Float))
    return func.sum(cast(Expense.amount, Float))


def run_spec(db: Session, spec: dict) -> dict:
    spec = spec or {}
    metric = spec.get("metric", "sum")
    if metric not in METRIC_OPTIONS:
        metric = "sum"
    group_by = spec.get("group_by", "category")
    if group_by not in GROUP_BY_OPTIONS:
        group_by = "category"
    filters = spec.get("filters", {}) or {}
    limit = int(spec.get("limit", 50) or 50)
    sort = spec.get("sort", "value_desc")

    metric_col = _metric_column(metric).label("value")

    if group_by == "none":
        stmt = select(metric_col)
        stmt = _apply_filters(stmt, filters, db)
        value = db.execute(stmt).scalar() or 0
        return {"data": [{"label": "Total", "value": round(float(value), 2)}],
                "total": round(float(value), 2), "group_by": group_by, "metric": metric}

    if group_by == "category":
        label_col = func.coalesce(Category.name, "Sin categoría").label("label")
        color_col = func.coalesce(Category.color, "#94a3b8").label("color")
        stmt = select(label_col, metric_col, color_col).select_from(Expense).outerjoin(
            Category, Expense.category_id == Category.id
        )
        stmt = _apply_filters(stmt, filters, db).group_by(label_col, color_col)
    elif group_by == "merchant":
        label_col = func.coalesce(func.nullif(Expense.merchant, ""), "Desconocido").label("label")
        stmt = select(label_col, metric_col)
        stmt = _apply_filters(stmt, filters, db).group_by(label_col)
    elif group_by == "currency":
        label_col = Expense.currency.label("label")
        stmt = select(label_col, metric_col)
        stmt = _apply_filters(stmt, filters, db).group_by(label_col)
    else:  # time buckets
        label_col = _period_label(group_by).label("label")
        stmt = select(label_col, metric_col).where(Expense.date.isnot(None))
        stmt = _apply_filters(stmt, filters, db).group_by(label_col)

    rows = db.execute(stmt).all()
    data = []
    for row in rows:
        item = {"label": row.label or "—", "value": round(float(row.value or 0), 2)}
        if hasattr(row, "color"):
            item["color"] = row.color
        data.append(item)

    if group_by in ("month", "week", "day", "year"):
        data.sort(key=lambda d: d["label"])
    elif sort == "value_asc":
        data.sort(key=lambda d: d["value"])
    elif sort == "label_asc":
        data.sort(key=lambda d: d["label"])
    else:
        data.sort(key=lambda d: d["value"], reverse=True)

    if limit and group_by not in ("month", "week", "day", "year"):
        data = data[:limit]

    total = round(sum(d["value"] for d in data), 2)
    return {"data": data, "total": total, "group_by": group_by, "metric": metric}
