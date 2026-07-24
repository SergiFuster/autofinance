import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { FileText, Trash2, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { EmptyState, Spinner, StatusBadge } from "../components/ui";
import { API } from "../lib/api";
import { cn, formatDate, relativeTime } from "../lib/utils";

const ACCEPT = ".pdf,.csv,.tsv,.xlsx,.xls,.md,.txt";

export function Upload() {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const { data: docs = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: API.documents,
    refetchInterval: 2500,
  });

  const upload = useMutation({
    mutationFn: (files: File[]) => API.uploadDocuments(files),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const del = useMutation({
    mutationFn: (id: number) => API.deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return;
    upload.mutate(Array.from(list));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Subir documentos</h1>
        <p className="subtle mt-1 text-sm">
          Arrastra extractos, facturas o listados. Se procesan en segundo plano y el LLM categoriza cada gasto.
        </p>
      </div>

      <motion.div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        whileHover={{ scale: 1.005 }}
        className={cn(
          "card flex cursor-pointer flex-col items-center justify-center border-2 border-dashed py-14 text-center transition-colors",
          dragging ? "border-brand-500 bg-brand-500/5" : "border-slate-300/70 dark:border-white/10"
        )}
      >
        <input ref={inputRef} type="file" multiple accept={ACCEPT} className="hidden"
          onChange={(e) => handleFiles(e.target.files)} />
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-500/10 text-brand-500">
          {upload.isPending ? <Spinner /> : <UploadCloud size={28} />}
        </div>
        <p className="text-base font-semibold">
          {upload.isPending ? "Subiendo…" : "Arrastra archivos o haz clic para seleccionar"}
        </p>
        <p className="subtle mt-1 text-xs">PDF · Excel · CSV · TSV · Markdown · TXT — varios a la vez</p>
      </motion.div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Documentos ({docs.length})</h2>
        {docs.length === 0 ? (
          <EmptyState icon={<FileText size={20} />} title="Todavía no has subido nada" />
        ) : (
          <div className="space-y-2">
            {docs.map((d) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                className="card flex items-center gap-4 p-4"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/5">
                  <FileText size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{d.original_name}</div>
                  <div className="subtle text-xs">
                    {relativeTime(d.created_at)} · {formatDate(d.created_at)}
                    {d.status === "done" && ` · ${d.num_expenses} gastos`}
                    {d.error && <span className="text-red-500"> · {d.error.slice(0, 60)}</span>}
                  </div>
                </div>
                <StatusBadge status={d.status} />
                <button onClick={() => del.mutate(d.id)} className="btn-ghost h-9 w-9 p-0 text-slate-400 hover:text-red-500">
                  <Trash2 size={16} />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
