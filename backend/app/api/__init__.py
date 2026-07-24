from fastapi import APIRouter

from app.api import (
    categories,
    chat,
    dashboards,
    documents,
    expenses,
    providers,
    stats,
    tasks,
    views,
)

api_router = APIRouter()
api_router.include_router(categories.router, prefix="/categories", tags=["categories"])
api_router.include_router(expenses.router, prefix="/expenses", tags=["expenses"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(tasks.router, prefix="/tasks", tags=["tasks"])
api_router.include_router(dashboards.router, prefix="/dashboards", tags=["dashboards"])
api_router.include_router(views.router, prefix="/views", tags=["views"])
api_router.include_router(providers.router, prefix="/providers", tags=["providers"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(stats.router, prefix="/stats", tags=["stats"])
