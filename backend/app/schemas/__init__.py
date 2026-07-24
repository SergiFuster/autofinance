from datetime import date as DateT, datetime as DateTimeT

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- categories
class CategoryBase(BaseModel):
    name: str
    color: str = "#6366f1"
    description: str = ""
    icon: str = "tag"


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: str | None = None
    color: str | None = None
    description: str | None = None
    icon: str | None = None


class CategoryOut(ORMModel, CategoryBase):
    id: int
    created_at: DateTimeT
    expense_count: int = 0
    total_amount: float = 0.0


# ------------------------------------------------------------------ expenses
class ExpenseOut(ORMModel):
    id: int
    document_id: int | None
    date: DateT | None
    description: str
    merchant: str
    amount: float
    currency: str
    category_id: int | None
    category_confidence: float
    created_at: DateTimeT


class ExpenseUpdate(BaseModel):
    date: DateT | None = None
    description: str | None = None
    merchant: str | None = None
    amount: float | None = None
    currency: str | None = None
    category_id: int | None = None


# ----------------------------------------------------------------- documents
class DocumentOut(ORMModel):
    id: int
    original_name: str
    content_type: str
    size: int
    status: str
    task_id: str
    error: str
    num_expenses: int
    created_at: DateTimeT


# --------------------------------------------------------------------- tasks
class TaskOut(ORMModel):
    id: int
    task_id: str
    kind: str
    status: str
    progress: int
    total: int
    message: str
    error: str
    ref_id: int | None
    created_at: DateTimeT
    updated_at: DateTimeT


# ---------------------------------------------------------------- dashboards
class DashboardCreate(BaseModel):
    name: str
    description: str = ""
    chart_type: str = "bar"
    spec: dict = Field(default_factory=dict)


class DashboardUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    chart_type: str | None = None
    spec: dict | None = None


class DashboardOut(ORMModel):
    id: int
    name: str
    description: str
    chart_type: str
    spec: dict
    created_by: str
    created_at: DateTimeT
    updated_at: DateTimeT


class DashboardGenerate(BaseModel):
    prompt: str
    save: bool = True


class DashboardData(BaseModel):
    data: list[dict]
    total: float
    group_by: str
    metric: str


# ------------------------------------------------------------------- views
class ViewItemIn(BaseModel):
    dashboard_id: int
    width: int = 6


class ViewCreate(BaseModel):
    name: str
    items: list[ViewItemIn] = Field(default_factory=list)


class ViewUpdate(BaseModel):
    name: str | None = None
    items: list[ViewItemIn] | None = None


class ViewItemOut(ORMModel):
    id: int
    dashboard_id: int
    position: int
    width: int


class ViewOut(ORMModel):
    id: int
    name: str
    position: int
    created_at: DateTimeT
    items: list[ViewItemOut]


# ---------------------------------------------------------------- providers
class ProviderBase(BaseModel):
    name: str
    provider_type: str = "ollama"
    base_url: str = ""
    api_key: str = ""
    chat_model: str = ""
    embedding_model: str = ""
    temperature: float = 0.2


class ProviderCreate(ProviderBase):
    pass


class ProviderUpdate(BaseModel):
    name: str | None = None
    provider_type: str | None = None
    base_url: str | None = None
    api_key: str | None = None
    chat_model: str | None = None
    embedding_model: str | None = None
    temperature: float | None = None


class ProviderOut(ORMModel):
    id: int
    name: str
    provider_type: str
    base_url: str
    chat_model: str
    embedding_model: str
    temperature: float
    is_active: bool
    has_api_key: bool = False


# --------------------------------------------------------------------- chat
class ChatRequest(BaseModel):
    message: str
    session_id: int | None = None


class ChatMessageOut(ORMModel):
    id: int
    role: str
    content: str
    sources: list
    created_at: DateTimeT


class ChatSessionOut(ORMModel):
    id: int
    title: str
    created_at: DateTimeT


class ChatResponse(BaseModel):
    session_id: int
    answer: str
    sources: list
