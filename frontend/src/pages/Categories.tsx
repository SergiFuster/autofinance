import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useState } from "react";
import { Field, Modal } from "../components/ui";
import { API, type Category } from "../lib/api";
import { formatCurrency, stagger } from "../lib/utils";

const PRESET_COLORS = [
  "#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4",
  "#008300", "#4a3aa7", "#e34948", "#8b5cf6", "#06b6d4",
];

export function Categories() {
  const qc = useQueryClient();
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: API.categories });
  const [editing, setEditing] = useState<Partial<Category> | null>(null);

  const save = useMutation({
    mutationFn: (c: Partial<Category>) =>
      c.id ? API.updateCategory(c.id, c) : API.createCategory(c),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      setEditing(null);
    },
  });
  const del = useMutation({
    mutationFn: (id: number) => API.deleteCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Categorías</h1>
          <p className="subtle mt-1 text-sm">Organiza tus gastos. El LLM usa estas categorías para clasificar.</p>
        </div>
        <button className="btn-primary" onClick={() => setEditing({ name: "", color: PRESET_COLORS[0], description: "" })}>
          <Plus size={16} /> Nueva categoría
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cats.map((c, i) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={stagger(i, 0.03)}
            className="card group flex items-center gap-4 p-4"
          >
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: `${c.color}22`, color: c.color }}>
              <Tag size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{c.name}</div>
              <div className="subtle text-xs">
                {c.expense_count} gastos · {formatCurrency(c.total_amount)}
              </div>
            </div>
            <div className="flex opacity-0 transition group-hover:opacity-100">
              <button className="btn-ghost h-9 w-9 p-0" onClick={() => setEditing(c)}><Pencil size={15} /></button>
              <button className="btn-ghost h-9 w-9 p-0 text-slate-400 hover:text-red-500" onClick={() => del.mutate(c.id)}><Trash2 size={15} /></button>
            </div>
          </motion.div>
        ))}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Editar categoría" : "Nueva categoría"}>
        {editing && (
          <div>
            <Field label="Nombre">
              <input className="input" value={editing.name || ""} autoFocus
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="p. ej. Alimentación" />
            </Field>
            <Field label="Descripción (ayuda al LLM)">
              <input className="input" value={editing.description || ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Supermercados, comida a domicilio…" />
            </Field>
            <Field label="Color">
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((col) => (
                  <button key={col} onClick={() => setEditing({ ...editing, color: col })}
                    className="h-8 w-8 rounded-lg ring-2 ring-offset-2 ring-offset-white transition dark:ring-offset-[#111827]"
                    style={{ background: col, boxShadow: editing.color === col ? `0 0 0 2px ${col}` : "none", outline: editing.color === col ? `2px solid ${col}` : "none" }} />
                ))}
              </div>
            </Field>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-outline" onClick={() => setEditing(null)}>Cancelar</button>
              <button className="btn-primary" disabled={!editing.name || save.isPending}
                onClick={() => save.mutate(editing)}>Guardar</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
