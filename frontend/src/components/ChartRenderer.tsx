import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartData, ChartType } from "../lib/api";
import { useTheme } from "../lib/theme";
import { colorAt, formatCurrency, prefersReducedMotion } from "../lib/utils";

interface Props {
  type: ChartType;
  data: ChartData;
  currency?: string;
  height?: number;
}

const ANIM = !prefersReducedMotion;

export function ChartRenderer({ type, data, currency = "EUR", height = 300 }: Props) {
  const { theme } = useTheme();
  const axis = theme === "dark" ? "#64748b" : "#94a3b8";
  const grid = theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)";
  const rows = data?.data || [];

  if (!rows.length && type !== "number") {
    return (
      <div className="flex h-full min-h-[220px] items-center justify-center text-sm subtle">
        Sin datos todavía. Sube documentos para ver este gráfico.
      </div>
    );
  }

  const fmt = (v: number) => formatCurrency(v, currency);
  const tooltip = (
    <Tooltip
      cursor={{ fill: theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.03)" }}
      contentStyle={{
        background: theme === "dark" ? "#0d1320" : "#ffffff",
        border: "none",
        borderRadius: 12,
        boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
        color: theme === "dark" ? "#e2e8f0" : "#0f172a",
        fontSize: 13,
      }}
      formatter={(v: any) => [fmt(Number(v)), ""]}
    />
  );

  if (type === "number") {
    return (
      <div className="flex h-full min-h-[180px] flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18 }}
          className="bg-gradient-to-br from-brand-500 to-violet-500 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent"
        >
          {fmt(data.total)}
        </motion.div>
        <div className="mt-2 text-sm subtle">{data.metric === "count" ? "registros" : "total"}</div>
      </div>
    );
  }

  if (type === "table") {
    return (
      <div className="max-h-[320px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white text-left text-xs uppercase tracking-wide subtle dark:bg-[#111827]">
            <tr>
              <th className="py-2 pr-4 font-semibold">Concepto</th>
              <th className="py-2 text-right font-semibold">Importe</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-100 dark:border-white/5">
                <td className="flex items-center gap-2 py-2 pr-4">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color || colorAt(i, theme) }} />
                  {r.label}
                </td>
                <td className="py-2 text-right font-medium tabular-nums">{fmt(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (type === "pie" || type === "donut") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={rows}
            dataKey="value"
            nameKey="label"
            innerRadius={type === "donut" ? "58%" : 0}
            outerRadius="80%"
            paddingAngle={2}
            stroke={theme === "dark" ? "#111827" : "#ffffff"}
            strokeWidth={2}
            isAnimationActive={ANIM} animationDuration={700}
          >
            {rows.map((r, i) => (
              <Cell key={i} fill={r.color || colorAt(i, theme)} />
            ))}
          </Pie>
          {tooltip}
          <Legend
            iconType="circle"
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(v) => <span className="text-slate-500 dark:text-slate-400">{v}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  const commonAxes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
      <XAxis dataKey="label" tick={{ fontSize: 12, fill: axis }} tickLine={false} axisLine={false}
        interval="preserveStartEnd" minTickGap={12} />
      <YAxis tick={{ fontSize: 12, fill: axis }} tickLine={false} axisLine={false} width={54}
        tickFormatter={(v) => new Intl.NumberFormat("es-ES", { notation: "compact" }).format(v)} />
    </>
  );

  if (type === "line") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          {commonAxes}
          {tooltip}
          <Line type="monotone" dataKey="value" stroke={colorAt(0, theme)} strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 0, fill: colorAt(0, theme) }} activeDot={{ r: 5 }}
            isAnimationActive={ANIM} animationDuration={800} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (type === "area") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colorAt(0, theme)} stopOpacity={0.35} />
              <stop offset="100%" stopColor={colorAt(0, theme)} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {commonAxes}
          {tooltip}
          <Area type="monotone" dataKey="value" stroke={colorAt(0, theme)} strokeWidth={2.5}
            fill="url(#areaFill)" isAnimationActive={ANIM} animationDuration={800} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  // bar (default)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {commonAxes}
        {tooltip}
        <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={ANIM} animationDuration={700} maxBarSize={48}>
          {rows.map((r, i) => (
            <Cell key={i} fill={r.color || colorAt(i, theme)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
