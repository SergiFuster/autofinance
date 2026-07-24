import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { CheckCircle2, Cpu, Plus, RefreshCw, Trash2, XCircle, Zap } from "lucide-react";
import { useState } from "react";
import { Field, Modal, Spinner } from "../components/ui";
import { API, type Provider } from "../lib/api";
import { cn, stagger } from "../lib/utils";

const TYPES = [
  { value: "ollama", label: "Ollama (local)" },
  { value: "openai", label: "OpenAI" },
  { value: "openai_compatible", label: "Compatible OpenAI" },
  { value: "anthropic", label: "Anthropic" },
];

const DEFAULTS: Record<string, Partial<Provider>> = {
  ollama: { base_url: "http://host.docker.internal:11434", chat_model: "llama3.1", embedding_model: "nomic-embed-text" },
  openai: { base_url: "https://api.openai.com/v1", chat_model: "gpt-4o-mini", embedding_model: "text-embedding-3-small" },
  openai_compatible: { base_url: "", chat_model: "", embedding_model: "" },
  anthropic: { base_url: "https://api.anthropic.com", chat_model: "claude-3-5-sonnet-20241022", embedding_model: "" },
};

export function Settings() {
  const qc = useQueryClient();
  const { data: providers = [] } = useQuery({ queryKey: ["providers"], queryFn: API.providers });
  const [editing, setEditing] = useState<(Partial<Provider> & { api_key?: string }) | null>(null);
  const [testResult, setTestResult] = useState<Record<number, { ok: boolean; message: string }>>({});
  const [models, setModels] = useState<string[]>([]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["providers"] });
  const save = useMutation({
    mutationFn: (p: Partial<Provider> & { api_key?: string }) =>
      p.id ? API.updateProvider(p.id, p) : API.createProvider(p),
    onSuccess: () => { invalidate(); setEditing(null); setModels([]); },
  });
  const activate = useMutation({ mutationFn: (id: number) => API.activateProvider(id), onSuccess: invalidate });
  const del = useMutation({ mutationFn: (id: number) => API.deleteProvider(id), onSuccess: invalidate });
  const test = useMutation({
    mutationFn: (id: number) => API.testProvider(id),
    onSuccess: (res, id) => setTestResult((r) => ({ ...r, [id]: res })),
  });
  const fetchModels = useMutation({
    mutationFn: (id: number) => API.providerModels(id),
    onSuccess: (res) => setModels(res.models),
  });

  const openNew = () => setEditing({ name: "", provider_type: "ollama", ...DEFAULTS.ollama, temperature: 0.2, api_key: "" });
  const changeType = (t: string) => setEditing((e) => ({ ...e!, provider_type: t, ...DEFAULTS[t] }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ajustes · Modelo LLM</h1>
          <p className="subtle mt-1 text-sm">Configura el proveedor de IA. Ollama funciona en local, sin claves ni internet.</p>
        </div>
        <button className="btn-primary" onClick={openNew}><Plus size={16} /> Añadir proveedor</button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {providers.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={stagger(i, 0.05)}
            className={cn("card p-5", p.is_active && "ring-2 ring-brand-500/40")}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><Cpu size={20} /></div>
                <div>
                  <div className="flex items-center gap-2 font-semibold">
                    {p.name}
                    {p.is_active && <span className="chip bg-brand-500/10 text-brand-600">Activo</span>}
                  </div>
                  <div className="subtle text-xs">{TYPES.find((t) => t.value === p.provider_type)?.label}</div>
                </div>
              </div>
              <div className="flex gap-1">
                <button className="btn-ghost h-9 w-9 p-0" onClick={() => setEditing({ ...p, api_key: "" })} title="Editar"><RefreshCw size={15} /></button>
                <button className="btn-ghost h-9 w-9 p-0 text-slate-400 hover:text-red-500" onClick={() => del.mutate(p.id)}><Trash2 size={15} /></button>
              </div>
            </div>

            <div className="mt-4 space-y-1 text-sm">
              <Row label="Chat" value={p.chat_model || "—"} />
              <Row label="Embeddings" value={p.embedding_model || "—"} />
              {p.base_url && <Row label="URL" value={p.base_url} />}
              {p.has_api_key && <Row label="API key" value="•••• configurada" />}
            </div>

            {testResult[p.id] && (
              <div className={cn("mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
                testResult[p.id].ok ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600")}>
                {testResult[p.id].ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                <span className="truncate">{testResult[p.id].ok ? `Conexión OK — ${testResult[p.id].message}` : testResult[p.id].message}</span>
              </div>
            )}

            <div className="mt-4 flex gap-2">
              {!p.is_active && <button className="btn-outline flex-1" onClick={() => activate.mutate(p.id)}><Zap size={15} /> Activar</button>}
              <button className="btn-outline flex-1" disabled={test.isPending} onClick={() => test.mutate(p.id)}>
                {test.isPending && test.variables === p.id ? <Spinner className="h-4 w-4" /> : "Probar conexión"}
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <Modal open={!!editing} onClose={() => { setEditing(null); setModels([]); }} title={editing?.id ? "Editar proveedor" : "Nuevo proveedor"} wide>
        {editing && (
          <div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nombre">
                <input className="input" value={editing.name || ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Ollama local" />
              </Field>
              <Field label="Tipo">
                <select className="input" value={editing.provider_type} onChange={(e) => changeType(e.target.value)}>
                  {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="URL base">
              <input className="input" value={editing.base_url || ""} onChange={(e) => setEditing({ ...editing, base_url: e.target.value })}
                placeholder="http://host.docker.internal:11434" />
            </Field>
            {editing.provider_type !== "ollama" && (
              <Field label="API key">
                <input className="input" type="password" value={editing.api_key || ""} onChange={(e) => setEditing({ ...editing, api_key: e.target.value })}
                  placeholder={editing.id ? "Dejar vacío para no cambiar" : "sk-…"} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Modelo de chat">
                <input className="input" list="model-list" value={editing.chat_model || ""} onChange={(e) => setEditing({ ...editing, chat_model: e.target.value })} placeholder="llama3.1" />
              </Field>
              <Field label="Modelo de embeddings">
                <input className="input" list="model-list" value={editing.embedding_model || ""} onChange={(e) => setEditing({ ...editing, embedding_model: e.target.value })} placeholder="nomic-embed-text" />
              </Field>
            </div>
            <datalist id="model-list">{models.map((m) => <option key={m} value={m} />)}</datalist>
            <Field label={`Temperatura: ${editing.temperature ?? 0.2}`}>
              <input type="range" min={0} max={1} step={0.1} value={editing.temperature ?? 0.2}
                onChange={(e) => setEditing({ ...editing, temperature: Number(e.target.value) })} className="w-full accent-brand-500" />
            </Field>
            {editing.id && (
              <button className="btn-ghost mb-2 text-sm text-brand-600" onClick={() => fetchModels.mutate(editing.id!)}>
                {fetchModels.isPending ? <Spinner className="h-4 w-4" /> : <RefreshCw size={14} />} Cargar modelos disponibles
              </button>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-outline" onClick={() => { setEditing(null); setModels([]); }}>Cancelar</button>
              <button className="btn-primary" disabled={!editing.name || save.isPending} onClick={() => save.mutate(editing)}>Guardar</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="subtle">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}
