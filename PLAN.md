# AutoFinance — Plan de ejecución

App de control de gastos: sube documentos (PDF/Excel/CSV/MD/TXT), un LLM categoriza cada gasto,
se guardan en base de datos, se crean dashboards (gráficos) y vistas, y hay un chat RAG (Qdrant).

## Stack
- **Backend**: FastAPI + SQLAlchemy + PostgreSQL + Celery + Redis + Qdrant
- **LLM**: proveedor configurable (Ollama principal, OpenAI, Anthropic) desde la web
- **Frontend**: Vite + React + TypeScript + TailwindCSS + Recharts + Framer Motion + TanStack Query
- **Infra**: Docker Compose (todo dockerizado)

## Fases
- [x] F0. Scaffold repo + estructura + plan
- [x] F1. Backend core: FastAPI, config, DB, modelos
- [x] F2. Proveedor LLM configurable + API de settings + test de conexión
- [x] F3. Ingesta documentos + parsing + Celery + seguimiento de tareas + categorización LLM
- [x] F4. CRUD categorías + API de gastos + motor de agregación
- [x] F5. Dashboards (spec) + generación por chat con LLM
- [x] F6. CRUD vistas
- [x] F7. RAG con Qdrant: ingesta + chat
- [x] F8. Frontend scaffold (layout, routing, theming)
- [x] F9. Frontend features conectadas al backend
- [x] F10. Gráficas bonitas + animaciones (paleta validada, accesible)
- [x] F11. Dockerizar todo + validar arranque end-to-end
- [x] F12. Validación visual del frontend (capturas headless, modo claro y oscuro)
- [x] F13. README + quickstart + repo GitHub

## Notas de validación
- Backend: health, categorías, gastos, dashboards, agregación, tareas y proveedores probados vía HTTP.
- Pipeline de ingesta (parsing + Celery + seguimiento de tareas) probado con CSV de ejemplo.
- Gráficos y toda la UI validados con capturas headless (Chrome) con datos de demostración.
- La categorización, la generación de gráficos por IA y el chat RAG requieren un LLM activo
  (Ollama por defecto); el proveedor viene preconfigurado y se prueba desde *Ajustes*.
