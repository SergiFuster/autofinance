import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { LayoutGrid, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import { DashboardCard } from "../components/DashboardCard";
import { EmptyState, Field, Modal, Spinner } from "../components/ui";
import { API } from "../lib/api";
import { stagger } from "../lib/utils";

const EXAMPLES = [
  "Gasto en restaurantes por mes este año",
  "Reparto de gastos por categoría en un donut",
  "Top 5 comercios donde más gasto",
  "Número total de gastos en transporte",
];

export function Dashboards() {
  const qc = useQueryClient();
  const { data: dashboards = [] } = useQuery({ queryKey: ["dashboards"], queryFn: API.dashboards });
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");

  const generate = useMutation({
    mutationFn: (p: string) => API.generateDashboard(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboards"] });
      setOpen(false);
      setPrompt("");
      setError("");
    },
    onError: (e: any) => setError(e?.response?.data?.detail || "No se pudo generar el gráfico."),
  });
  const del = useMutation({
    mutationFn: (id: number) => API.deleteDashboard(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dashboards"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gráficos</h1>
          <p className="subtle mt-1 text-sm">Crea visualizaciones describiéndolas en lenguaje natural.</p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}>
          <Sparkles size={16} /> Crear con IA
        </button>
      </div>

      {dashboards.length === 0 ? (
        <EmptyState icon={<LayoutGrid size={22} />} title="Sin gráficos"
          description="Genera tu primer gráfico describiéndolo con palabras."
          action={<button className="btn-primary" onClick={() => setOpen(true)}><Sparkles size={16} /> Crear con IA</button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dashboards.map((d, i) => (
            <motion.div key={d.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={stagger(i, 0.04)}>
              <DashboardCard dashboard={d} onDelete={() => del.mutate(d.id)} />
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Crear gráfico con IA" wide>
        <p className="subtle mb-4 text-sm">Describe qué quieres visualizar. El asistente elegirá el tipo de gráfico y los datos.</p>
        <Field label="Descripción">
          <textarea className="input min-h-[100px] resize-none" value={prompt} autoFocus
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="p. ej. Evolución de mi gasto en alimentación mes a mes" />
        </Field>
        <div className="mb-2 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setPrompt(ex)}
              className="chip bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">
              {ex}
            </button>
          ))}
        </div>
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => setOpen(false)}>Cancelar</button>
          <button className="btn-primary" disabled={!prompt.trim() || generate.isPending}
            onClick={() => generate.mutate(prompt)}>
            {generate.isPending ? <><Spinner className="h-4 w-4" /> Generando…</> : <><Wand2 size={16} /> Generar</>}
          </button>
        </div>
      </Modal>
    </div>
  );
}
