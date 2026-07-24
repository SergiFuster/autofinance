<div align="center">

# 💸 AutoFinance

### Controla tus gastos con IA — 100% local y privado

Sube tus extractos y facturas, deja que un modelo de lenguaje (LLM) categorice cada gasto,
y explora tus finanzas con gráficos preciosos, vistas personalizadas y un asistente que
responde a tus preguntas.

**Sin nubes. Sin cuentas. Sin claves.** Todo corre en tu ordenador con Docker y [Ollama](https://ollama.com).

</div>

---

## ✨ Qué puede hacer

- 📤 **Sube muchos documentos a la vez** — PDF, Excel, CSV, TSV, Markdown y TXT.
- 🤖 **Categorización automática con IA** — cada gasto se clasifica solo usando el LLM que tú elijas.
- ⚙️ **Procesamiento en segundo plano** — sube 100 archivos y sigue trabajando; un centro de tareas te muestra el progreso en vivo.
- 📊 **Gráficos que quitan el hipo** — tartas, donuts, líneas, áreas y barras animadas y accesibles.
- 🪄 **Crea gráficos hablando** — describe lo que quieres ver («gasto en restaurantes por mes») y la IA lo construye.
- 🗂️ **Vistas personalizadas** — arma páginas con los gráficos que quieras, repetidos y del tamaño que prefieras.
- 🏷️ **Categorías a tu medida** — créalas y edítalas desde la web, con color propio.
- 💬 **Asistente con RAG** — pregunta sobre tus gastos, categorías, gráficos y vistas. Usa búsqueda semántica (Qdrant).
- 🧠 **Elige tu modelo** — Ollama (local, recomendado), OpenAI, Anthropic o cualquier API compatible con OpenAI. Todo configurable desde la web.
- 🌗 **Modo claro y oscuro** — bonito en ambos, con respeto por `prefers-reduced-motion`.

---

## 🚀 Puesta en marcha (5 minutos)

### 1. Requisitos

Solo necesitas **[Docker](https://docs.docker.com/get-docker/)** (incluye Docker Compose). Nada más.

Para la parte de IA, lo más sencillo y privado es **[Ollama](https://ollama.com/download)** corriendo en tu ordenador.

### 2. Instala Ollama y descarga los modelos (recomendado)

```bash
# instala Ollama desde https://ollama.com/download y luego:
ollama pull llama3.1            # modelo de chat / categorización
ollama pull nomic-embed-text   # modelo de embeddings para el asistente (RAG)
```

> ¿Prefieres OpenAI, Anthropic u otro proveedor? No hace falta Ollama: lo configuras después desde **Ajustes** en la web.

### 3. Arranca AutoFinance

```bash
git clone https://github.com/SergiFuster/autofinance.git
cd autofinance
docker compose up -d
```

La primera vez tarda un par de minutos en construir. Cuando termine:

| Servicio | URL |
|---|---|
| 🖥️ **Aplicación web** | http://localhost:3000 |
| 🔌 API (documentación) | http://localhost:8000/docs |

¡Y ya está! Abre **http://localhost:3000** y empieza a subir documentos.

---

## 🧭 Cómo se usa

1. **Ajustes** → comprueba que el proveedor «Ollama local» está activo y pulsa *Probar conexión*.
   (Si usas OpenAI/Anthropic, añade el proveedor con tu clave y actívalo.)
2. **Subir documentos** → arrastra tus extractos o facturas. Verás el progreso en el icono de tareas ↗ arriba a la derecha.
3. **Gastos** → revisa lo importado; cambia la categoría de cualquier gasto con un clic.
4. **Categorías** → crea o edita categorías (la IA las usa para clasificar).
5. **Gráficos** → mira los gráficos predefinidos o pulsa *Crear con IA* y describe el que quieras.
6. **Vistas** → crea páginas y coloca en ellas los gráficos que más te interesen.
7. **Asistente** → pregunta cosas como «¿Cuánto gasté en transporte este mes?».

---

## 🏗️ Cómo está hecho

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│   Frontend  │────▶│   Backend    │────▶│  PostgreSQL  │
│ React + Vite│     │   FastAPI    │     │  (gastos)    │
└─────────────┘     └──────┬───────┘     └──────────────┘
                           │
              ┌────────────┼─────────────┐
              ▼            ▼             ▼
        ┌──────────┐ ┌──────────┐ ┌──────────┐
        │  Celery  │ │  Qdrant  │ │  Ollama  │
        │ + Redis  │ │  (RAG)   │ │  (LLM)   │
        │ (tareas) │ │          │ │          │
        └──────────┘ └──────────┘ └──────────┘
```

- **Backend**: FastAPI, SQLAlchemy, PostgreSQL, Celery + Redis (tareas en segundo plano), Qdrant (búsqueda semántica).
- **Frontend**: React, TypeScript, Vite, TailwindCSS, Recharts (gráficos), Framer Motion (animaciones), TanStack Query.
- **IA**: capa unificada que habla con Ollama, OpenAI, Anthropic o APIs compatibles con OpenAI.
- **Gráficos por IA**: el LLM genera una *especificación declarativa* segura (tipo de gráfico + agregación) que el backend ejecuta contra la base de datos. No se ejecuta código generado.

---

## ⚙️ Configuración avanzada

Todo funciona por defecto, pero puedes ajustar variables de entorno del servicio `backend`/`worker`
en `docker-compose.yml` (o con un archivo `.env`, ver `.env.example`):

| Variable | Por defecto | Descripción |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://host.docker.internal:11434` | Dónde está tu Ollama |
| `CHAT_MODEL` | `llama3.1` | Modelo de chat/categorización por defecto |
| `EMBEDDING_MODEL` | `nomic-embed-text` | Modelo de embeddings por defecto |

> En Linux, `host.docker.internal` se resuelve gracias a `extra_hosts` ya configurado en el compose.

---

## 🛠️ Solución de problemas

- **El asistente o la categorización no responden** → ve a *Ajustes* y pulsa *Probar conexión*. Asegúrate de que Ollama está corriendo (`ollama list`) y de haber descargado los modelos.
- **No detecta gastos en un documento** → prueba con un CSV/Excel claro (hay ejemplos en la carpeta [`samples/`](samples/)). Modelos pequeños extraen peor; prueba `llama3.1` o superior.
- **El asistente no encuentra nada** → el RAG necesita el modelo de embeddings (`nomic-embed-text`).
- **Empezar de cero** → `docker compose down -v` borra todos los datos y vuelve a arrancar limpio.

---

## 📄 Licencia

MIT — haz lo que quieras. Ver [LICENSE](LICENSE).
