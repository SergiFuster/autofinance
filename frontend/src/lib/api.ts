import axios from "axios";

export const api = axios.create({ baseURL: "/api" });

// ---- Types ---------------------------------------------------------------
export interface Category {
  id: number;
  name: string;
  color: string;
  description: string;
  icon: string;
  created_at: string;
  expense_count: number;
  total_amount: number;
}

export interface Expense {
  id: number;
  document_id: number | null;
  date: string | null;
  description: string;
  merchant: string;
  amount: number;
  currency: string;
  category_id: number | null;
  category_confidence: number;
  created_at: string;
}

export interface Document {
  id: number;
  original_name: string;
  content_type: string;
  size: number;
  status: string;
  task_id: string;
  error: string;
  num_expenses: number;
  created_at: string;
}

export interface TaskRecord {
  id: number;
  task_id: string;
  kind: string;
  status: string;
  progress: number;
  total: number;
  message: string;
  error: string;
  ref_id: number | null;
  created_at: string;
  updated_at: string;
}

export type ChartType = "bar" | "line" | "area" | "pie" | "donut" | "number" | "table";

export interface Dashboard {
  id: number;
  name: string;
  description: string;
  chart_type: ChartType;
  spec: Record<string, any>;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ChartData {
  data: { label: string; value: number; color?: string }[];
  total: number;
  group_by: string;
  metric: string;
}

export interface ViewItem {
  id: number;
  dashboard_id: number;
  position: number;
  width: number;
}

export interface View {
  id: number;
  name: string;
  position: number;
  created_at: string;
  items: ViewItem[];
}

export interface Provider {
  id: number;
  name: string;
  provider_type: string;
  base_url: string;
  chat_model: string;
  embedding_model: string;
  temperature: number;
  is_active: boolean;
  has_api_key: boolean;
}

export interface Overview {
  total_amount: number;
  expense_count: number;
  category_count: number;
  document_count: number;
  avg_amount: number;
  month_total: number;
  by_category: { label: string; value: number; color?: string }[];
  by_month: { label: string; value: number }[];
  top_merchants: { label: string; value: number }[];
}

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  sources?: any[];
  created_at?: string;
}

// ---- Endpoints -----------------------------------------------------------
export const API = {
  overview: () => api.get<Overview>("/stats/overview").then((r) => r.data),

  categories: () => api.get<Category[]>("/categories").then((r) => r.data),
  createCategory: (b: Partial<Category>) => api.post<Category>("/categories", b).then((r) => r.data),
  updateCategory: (id: number, b: Partial<Category>) =>
    api.patch<Category>(`/categories/${id}`, b).then((r) => r.data),
  deleteCategory: (id: number) => api.delete(`/categories/${id}`),

  expenses: (params?: Record<string, any>) =>
    api.get<{ total: number; items: Expense[] }>("/expenses", { params }).then((r) => r.data),
  updateExpense: (id: number, b: Partial<Expense>) =>
    api.patch<Expense>(`/expenses/${id}`, b).then((r) => r.data),
  deleteExpense: (id: number) => api.delete(`/expenses/${id}`),

  documents: () => api.get<Document[]>("/documents").then((r) => r.data),
  uploadDocuments: (files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return api.post<Document[]>("/documents/upload", fd).then((r) => r.data);
  },
  deleteDocument: (id: number) => api.delete(`/documents/${id}`),

  tasks: (activeOnly = false) =>
    api.get<TaskRecord[]>("/tasks", { params: { active_only: activeOnly } }).then((r) => r.data),

  dashboards: () => api.get<Dashboard[]>("/dashboards").then((r) => r.data),
  createDashboard: (b: Partial<Dashboard>) =>
    api.post<Dashboard>("/dashboards", b).then((r) => r.data),
  generateDashboard: (prompt: string) =>
    api.post<Dashboard>("/dashboards/generate", { prompt, save: true }).then((r) => r.data),
  updateDashboard: (id: number, b: Partial<Dashboard>) =>
    api.patch<Dashboard>(`/dashboards/${id}`, b).then((r) => r.data),
  deleteDashboard: (id: number) => api.delete(`/dashboards/${id}`),
  dashboardData: (id: number) => api.get<ChartData>(`/dashboards/${id}/data`).then((r) => r.data),

  views: () => api.get<View[]>("/views").then((r) => r.data),
  view: (id: number) => api.get<View>(`/views/${id}`).then((r) => r.data),
  createView: (b: { name: string; items: { dashboard_id: number; width: number }[] }) =>
    api.post<View>("/views", b).then((r) => r.data),
  updateView: (id: number, b: any) => api.patch<View>(`/views/${id}`, b).then((r) => r.data),
  deleteView: (id: number) => api.delete(`/views/${id}`),

  providers: () => api.get<Provider[]>("/providers").then((r) => r.data),
  createProvider: (b: Partial<Provider> & { api_key?: string }) =>
    api.post<Provider>("/providers", b).then((r) => r.data),
  updateProvider: (id: number, b: any) => api.patch<Provider>(`/providers/${id}`, b).then((r) => r.data),
  activateProvider: (id: number) => api.post<Provider>(`/providers/${id}/activate`).then((r) => r.data),
  deleteProvider: (id: number) => api.delete(`/providers/${id}`),
  testProvider: (id: number) =>
    api.post<{ ok: boolean; message: string }>(`/providers/${id}/test`).then((r) => r.data),
  providerModels: (id: number) =>
    api.post<{ models: string[] }>(`/providers/${id}/models`).then((r) => r.data),

  chatSessions: () => api.get("/chat/sessions").then((r) => r.data),
  sessionMessages: (id: number) =>
    api.get<ChatMessage[]>(`/chat/sessions/${id}`).then((r) => r.data),
  sendChat: (message: string, session_id?: number) =>
    api
      .post<{ session_id: number; answer: string; sources: any[] }>("/chat", { message, session_id })
      .then((r) => r.data),
};
