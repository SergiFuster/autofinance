import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Receipt, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "../components/ui";
import { API } from "../lib/api";
import { formatCurrency, formatDate } from "../lib/utils";

export function Expenses() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");

  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: API.categories });
  const catMap = useMemo(() => Object.fromEntries(cats.map((c) => [c.id, c])), [cats]);

  const { data } = useQuery({
    queryKey: ["expenses", search, categoryId],
    queryFn: () => API.expenses({ search: search || undefined, category_id: categoryId || undefined, limit: 200 }),
  });

  const update = useMutation({
    mutationFn: ({ id, category_id }: { id: number; category_id: number | null }) =>
      API.updateExpense(id, { category_id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
  const del = useMutation({
    mutationFn: (id: number) => API.deleteExpense(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  const items = data?.items || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Gastos</h1>
        <p className="subtle mt-1 text-sm">{data?.total ?? 0} movimientos registrados.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Buscar por concepto o comercio…"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input sm:w-56" value={categoryId}
          onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}>
          <option value="">Todas las categorías</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Receipt size={20} />} title="No hay gastos que mostrar" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide subtle dark:border-white/5">
                <tr>
                  <th className="px-4 py-3 font-semibold">Fecha</th>
                  <th className="px-4 py-3 font-semibold">Concepto</th>
                  <th className="px-4 py-3 font-semibold">Comercio</th>
                  <th className="px-4 py-3 font-semibold">Categoría</th>
                  <th className="px-4 py-3 text-right font-semibold">Importe</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((e, i) => (
                  <motion.tr key={e.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i * 0.01, 0.3) }}
                    className="group border-b border-slate-50 last:border-0 hover:bg-slate-50/60 dark:border-white/5 dark:hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 subtle">{formatDate(e.date)}</td>
                    <td className="max-w-xs truncate px-4 py-3 font-medium">{e.description || "—"}</td>
                    <td className="px-4 py-3 subtle">{e.merchant || "—"}</td>
                    <td className="px-4 py-3">
                      <select
                        className="rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-sm outline-none hover:border-slate-200 focus:border-brand-400 dark:hover:border-white/10"
                        value={e.category_id ?? ""}
                        style={{ color: e.category_id ? catMap[e.category_id]?.color : undefined }}
                        onChange={(ev) => update.mutate({ id: e.id, category_id: ev.target.value ? Number(ev.target.value) : null })}>
                        <option value="">Sin categoría</option>
                        {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(e.amount, e.currency)}
                    </td>
                    <td className="px-2">
                      <button onClick={() => del.mutate(e.id)}
                        className="btn-ghost h-8 w-8 p-0 text-slate-300 opacity-0 transition hover:text-red-500 group-hover:opacity-100">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
