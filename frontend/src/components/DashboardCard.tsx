import { useQuery } from "@tanstack/react-query";
import { Sparkles, Trash2 } from "lucide-react";
import { ChartRenderer } from "./ChartRenderer";
import { Skeleton } from "./ui";
import { API, type Dashboard } from "../lib/api";

export function DashboardCard({
  dashboard,
  onDelete,
  height = 260,
}: {
  dashboard: Dashboard;
  onDelete?: () => void;
  height?: number;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-data", dashboard.id],
    queryFn: () => API.dashboardData(dashboard.id),
  });

  return (
    <div className="card group flex flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 truncate text-sm font-semibold">
            {dashboard.created_by === "ai" && <Sparkles size={14} className="shrink-0 text-brand-500" />}
            {dashboard.name}
          </h3>
          {dashboard.description && <p className="subtle mt-0.5 truncate text-xs">{dashboard.description}</p>}
        </div>
        {onDelete && (
          <button onClick={onDelete}
            className="btn-ghost h-8 w-8 shrink-0 p-0 text-slate-300 opacity-0 transition hover:text-red-500 group-hover:opacity-100">
            <Trash2 size={15} />
          </button>
        )}
      </div>
      <div className="flex-1">
        {isLoading || !data ? (
          <Skeleton className="h-[260px] w-full" />
        ) : (
          <ChartRenderer type={dashboard.chart_type} data={data} height={height} />
        )}
      </div>
    </div>
  );
}
