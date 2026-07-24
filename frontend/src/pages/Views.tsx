import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { LayoutDashboard, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Field, Modal } from "../components/ui";
import { API } from "../lib/api";
import { stagger } from "../lib/utils";

export function Views() {
  const qc = useQueryClient();
  const { data: views = [] } = useQuery({ queryKey: ["views"], queryFn: API.views });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: (n: string) => API.createView({ name: n, items: [] }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["views"] });
      setOpen(false);
      setName("");
    },
  });
  const del = useMutation({
    mutationFn: (id: number) => API.deleteView(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["views"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Vistas</h1>
          <p className="subtle mt-1 text-sm">Páginas personalizadas donde combinas los gráficos que quieras.</p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nueva vista</button>
      </div>

      {views.length === 0 ? (
        <EmptyState icon={<LayoutDashboard size={22} />} title="Sin vistas"
          description="Crea una vista y coloca en ella los gráficos que más te interesen."
          action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nueva vista</button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {views.map((v, i) => (
            <motion.div key={v.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={stagger(i, 0.04)}>
              <Link to={`/views/${v.id}`}
                className="card group flex items-center gap-4 p-5 transition hover:shadow-glow">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white">
                  <LayoutDashboard size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{v.name}</div>
                  <div className="subtle text-xs">{v.items.length} gráfico(s)</div>
                </div>
                <button onClick={(e) => { e.preventDefault(); del.mutate(v.id); }}
                  className="btn-ghost h-9 w-9 p-0 text-slate-300 opacity-0 transition hover:text-red-500 group-hover:opacity-100">
                  <Trash2 size={16} />
                </button>
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Nueva vista">
        <Field label="Nombre de la vista">
          <input className="input" value={name} autoFocus onChange={(e) => setName(e.target.value)}
            placeholder="p. ej. Gastos del hogar" onKeyDown={(e) => e.key === "Enter" && name && create.mutate(name)} />
        </Field>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => setOpen(false)}>Cancelar</button>
          <button className="btn-primary" disabled={!name.trim() || create.isPending} onClick={() => create.mutate(name)}>Crear</button>
        </div>
      </Modal>
    </div>
  );
}
