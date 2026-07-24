import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Maximize2, Minimize2, Pencil, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DashboardCard } from "../components/DashboardCard";
import { EmptyState, Modal } from "../components/ui";
import { API, type Dashboard } from "../lib/api";

interface Item { dashboard_id: number; width: number }

export function ViewDetail() {
  const { id } = useParams();
  const viewId = Number(id);
  const qc = useQueryClient();

  const { data: view } = useQuery({ queryKey: ["view", viewId], queryFn: () => API.view(viewId) });
  const { data: dashboards = [] } = useQuery({ queryKey: ["dashboards"], queryFn: API.dashboards });

  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (view) {
      setItems(view.items.map((it) => ({ dashboard_id: it.dashboard_id, width: it.width })));
      setName(view.name);
    }
  }, [view]);

  const save = useMutation({
    mutationFn: (payload: { name?: string; items?: Item[] }) => API.updateView(viewId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["view", viewId] }),
  });

  const persist = (next: Item[]) => { setItems(next); save.mutate({ items: next }); };
  const dashById = (dId: number) => dashboards.find((d) => d.id === dId) as Dashboard | undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/views" className="btn-ghost h-10 w-10 p-0"><ArrowLeft size={18} /></Link>
        {editingName ? (
          <div className="flex items-center gap-2">
            <input className="input w-64" value={name} autoFocus onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { save.mutate({ name }); setEditingName(false); } }} />
            <button className="btn-primary h-10 w-10 p-0" onClick={() => { save.mutate({ name }); setEditingName(false); }}><Check size={16} /></button>
          </div>
        ) : (
          <h1 className="group flex cursor-pointer items-center gap-2 text-2xl font-bold tracking-tight"
            onClick={() => setEditingName(true)}>
            {name}
            <Pencil size={16} className="text-slate-300 opacity-0 transition group-hover:opacity-100" />
          </h1>
        )}
        <div className="flex-1" />
        <button className="btn-primary" onClick={() => setPicker(true)}><Plus size={16} /> Añadir gráfico</button>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Plus size={22} />} title="Vista vacía"
          description="Añade gráficos existentes. Puedes repetir el mismo tantas veces como quieras."
          action={<button className="btn-primary" onClick={() => setPicker(true)}><Plus size={16} /> Añadir gráfico</button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((it, i) => {
            const d = dashById(it.dashboard_id);
            if (!d) return null;
            return (
              <div key={i} className={it.width >= 12 ? "md:col-span-2" : ""}>
                <div className="relative">
                  <div className="absolute right-2 top-2 z-10 flex gap-1">
                    <button className="btn-ghost h-8 w-8 rounded-lg bg-white/70 p-0 backdrop-blur dark:bg-black/30"
                      onClick={() => persist(items.map((x, xi) => xi === i ? { ...x, width: x.width >= 12 ? 6 : 12 } : x))}>
                      {it.width >= 12 ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                    </button>
                    <button className="btn-ghost h-8 w-8 rounded-lg bg-white/70 p-0 text-red-500 backdrop-blur dark:bg-black/30"
                      onClick={() => persist(items.filter((_, xi) => xi !== i))}>
                      <X size={14} />
                    </button>
                  </div>
                  <DashboardCard dashboard={d} height={280} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={picker} onClose={() => setPicker(false)} title="Añadir gráfico a la vista" wide>
        <div className="grid max-h-[60vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {dashboards.map((d) => (
            <button key={d.id}
              onClick={() => { persist([...items, { dashboard_id: d.id, width: 6 }]); setPicker(false); }}
              className="card flex items-center gap-3 p-3 text-left transition hover:shadow-glow">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500/10 text-xs font-bold uppercase text-brand-500">
                {d.chart_type.slice(0, 3)}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{d.name}</div>
                <div className="subtle truncate text-xs">{d.description || d.chart_type}</div>
              </div>
            </button>
          ))}
          {dashboards.length === 0 && <p className="subtle col-span-2 py-6 text-center text-sm">Crea gráficos primero en la sección «Gráficos».</p>}
        </div>
      </Modal>
    </div>
  );
}
