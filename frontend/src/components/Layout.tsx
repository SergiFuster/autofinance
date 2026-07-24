import { motion } from "framer-motion";
import {
  LayoutDashboard,
  LayoutGrid,
  Moon,
  MessagesSquare,
  Receipt,
  Settings as SettingsIcon,
  Sun,
  Tags,
  Upload as UploadIcon,
  Wallet,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useTheme } from "../lib/theme";
import { cn } from "../lib/utils";
import { TaskCenter } from "./TaskCenter";

const NAV = [
  { to: "/", label: "Resumen", icon: LayoutDashboard, end: true },
  { to: "/upload", label: "Subir documentos", icon: UploadIcon },
  { to: "/expenses", label: "Gastos", icon: Receipt },
  { to: "/categories", label: "Categorías", icon: Tags },
  { to: "/dashboards", label: "Gráficos", icon: LayoutGrid },
  { to: "/views", label: "Vistas", icon: LayoutDashboard },
  { to: "/chat", label: "Asistente", icon: MessagesSquare },
  { to: "/settings", label: "Ajustes", icon: SettingsIcon },
];

export function Layout() {
  const { theme, toggle } = useTheme();
  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white/70 px-4 py-6 backdrop-blur dark:border-white/5 dark:bg-[#0d1220]/70 md:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-glow">
            <Wallet size={18} />
          </div>
          <div>
            <div className="text-sm font-bold leading-none">AutoFinance</div>
            <div className="mt-1 text-[11px] subtle">Control de gastos</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "text-brand-600 dark:text-white"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-xl bg-brand-500/10 dark:bg-white/5"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <item.icon size={18} className="relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="px-2 text-[11px] subtle">v1.0 · Local & privado</div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/70 bg-white/70 px-5 py-3 backdrop-blur dark:border-white/5 dark:bg-[#0b0f19]/70">
          <MobileNav />
          <div className="flex items-center gap-2">
            <TaskCenter />
            <button onClick={toggle} className="btn-ghost h-10 w-10 p-0" title="Tema">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function MobileNav() {
  return (
    <div className="flex items-center gap-2 md:hidden">
      <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 text-white">
        <Wallet size={16} />
      </div>
      <span className="font-bold">AutoFinance</span>
    </div>
  );
}
