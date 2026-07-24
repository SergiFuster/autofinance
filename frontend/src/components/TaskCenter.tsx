import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ListChecks, Loader2, XCircle } from "lucide-react";
import { useState } from "react";
import { API, type TaskRecord } from "../lib/api";
import { relativeTime } from "../lib/utils";
import { StatusBadge } from "./ui";

export function TaskCenter() {
  const [open, setOpen] = useState(false);
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => API.tasks(false),
    refetchInterval: 2500,
  });
  const active = tasks.filter((t) => ["queued", "running"].includes(t.status));

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost relative h-10 w-10 p-0"
        title="Tareas"
      >
        <ListChecks size={18} />
        {active.length > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
            {active.length}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              className="card absolute right-0 top-12 z-40 max-h-[70vh] w-80 overflow-y-auto p-2"
            >
              <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tareas en segundo plano
              </div>
              {tasks.length === 0 && (
                <p className="px-3 py-6 text-center text-sm subtle">No hay tareas todavía.</p>
              )}
              {tasks.slice(0, 12).map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function TaskRow({ task }: { task: TaskRecord }) {
  const running = ["queued", "running"].includes(task.status);
  return (
    <div className="rounded-xl px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5">
      <div className="flex items-center gap-2">
        {running ? (
          <Loader2 size={15} className="animate-spin text-brand-500" />
        ) : task.status === "success" ? (
          <CheckCircle2 size={15} className="text-emerald-500" />
        ) : (
          <XCircle size={15} className="text-red-500" />
        )}
        <span className="flex-1 truncate text-sm font-medium">{task.message || task.kind}</span>
        <StatusBadge status={task.status} />
      </div>
      {running && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <motion.div
            className="h-full rounded-full bg-brand-500"
            animate={{ width: `${task.progress}%` }}
            transition={{ ease: "easeOut" }}
          />
        </div>
      )}
      <div className="mt-1 text-[11px] subtle">{relativeTime(task.created_at)}</div>
    </div>
  );
}
