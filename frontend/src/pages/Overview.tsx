import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { CreditCard, FileText, Layers, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { ChartRenderer } from "../components/ChartRenderer";
import { EmptyState, Skeleton } from "../components/ui";
import { API } from "../lib/api";
import { formatCurrency, formatNumber, stagger } from "../lib/utils";

export function Overview() {
  const { data, isLoading } = useQuery({ queryKey: ["overview"], queryFn: API.overview });

  if (isLoading) return <OverviewSkeleton />;

  const empty = (data?.expense_count || 0) === 0;

  const stats = [
    { label: "Gasto total", value: formatCurrency(data?.total_amount || 0), icon: Wallet, accent: "from-brand-500 to-violet-500" },
    { label: "Este mes", value: formatCurrency(data?.month_total || 0), icon: TrendingUp, accent: "from-emerald-500 to-teal-500" },
    { label: "Gastos", value: formatNumber(data?.expense_count || 0), icon: Receipt, accent: "from-orange-500 to-amber-500" },
    { label: "Gasto medio", value: formatCurrency(data?.avg_amount || 0), icon: CreditCard, accent: "from-pink-500 to-rose-500" },
  ];

  return (
    <div className="space-y-7">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="text-2xl font-bold tracking-tight"
        >
          Resumen financiero
        </motion.h1>
        <p className="subtle mt-1 text-sm">Una vista rápida de a dónde va tu dinero.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={stagger(i, 0.06)}
            className="card group relative overflow-hidden p-5"
          >
            <div className={`absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gradient-to-br ${s.accent} opacity-10 blur-xl transition group-hover:opacity-20`} />
            <div className={`mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${s.accent} text-white shadow-sm`}>
              <s.icon size={18} />
            </div>
            <div className="text-2xl font-bold tracking-tight tabular-nums">{s.value}</div>
            <div className="subtle mt-0.5 text-xs font-medium">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {empty ? (
        <EmptyState
          icon={<FileText size={22} />}
          title="Aún no hay gastos"
          description="Sube tus primeros documentos (PDF, Excel, CSV…) y el asistente los categorizará automáticamente."
          action={<Link to="/upload" className="btn-primary">Subir documentos</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ChartCard title="Gasto por categoría" className="lg:col-span-1">
            <ChartRenderer type="donut" data={{ data: data!.by_category, total: data!.total_amount, group_by: "category", metric: "sum" }} height={280} />
          </ChartCard>
          <ChartCard title="Evolución mensual" className="lg:col-span-2">
            <ChartRenderer type="area" data={{ data: data!.by_month, total: 0, group_by: "month", metric: "sum" }} height={280} />
          </ChartCard>
          <ChartCard title="Top comercios" className="lg:col-span-3">
            <ChartRenderer type="bar" data={{ data: data!.top_merchants, total: 0, group_by: "merchant", metric: "sum" }} height={280} />
          </ChartCard>
        </div>
      )}
    </div>
  );
}

function ChartCard({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className={`card p-5 ${className}`}
    >
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <Layers size={15} className="text-brand-500" /> {title}
      </h3>
      {children}
    </motion.div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-7">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-1" />
        <Skeleton className="h-72 lg:col-span-2" />
      </div>
    </div>
  );
}
