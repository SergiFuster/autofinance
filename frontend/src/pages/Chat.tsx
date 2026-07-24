import { useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { MessagesSquare, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "../components/ui";
import { API, type ChatMessage } from "../lib/api";

const SUGGESTIONS = [
  "¿Cuánto he gastado este mes?",
  "¿En qué categoría gasto más?",
  "Resume mis gastos en restaurantes",
  "¿Qué vistas y gráficos tengo creados?",
];

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<number | undefined>();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = useMutation({
    mutationFn: (msg: string) => API.sendChat(msg, sessionId),
    onSuccess: (res) => {
      setSessionId(res.session_id);
      setMessages((m) => [...m, { role: "assistant", content: res.answer, sources: res.sources }]);
    },
    onError: (e: any) => setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${e?.response?.data?.detail || "Error al consultar el modelo."}` }]),
  });

  const submit = (text: string) => {
    if (!text.trim()) return;
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    send.mutate(text);
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col">
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <MessagesSquare className="text-brand-500" /> Asistente
        </h1>
        <p className="subtle mt-1 text-sm">Pregunta sobre tus gastos, categorías, gráficos y vistas.</p>
      </div>

      <div className="card flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-glow">
              <Sparkles size={24} />
            </div>
            <p className="font-semibold">¿En qué puedo ayudarte?</p>
            <p className="subtle mt-1 text-sm">Prueba con una de estas preguntas:</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => submit(s)}
                  className="chip bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={m.role === "user"
                  ? "max-w-[80%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white"
                  : "max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-2.5 text-sm dark:bg-white/5"}>
                  <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                  {!!m.sources?.length && (
                    <div className="mt-2 border-t border-black/5 pt-2 text-xs opacity-70 dark:border-white/10">
                      {m.sources.length} fuente(s) consultada(s)
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
            {send.isPending && (
              <div className="flex items-center gap-2 text-sm subtle"><Spinner className="h-4 w-4" /> Pensando…</div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <input className="input flex-1" placeholder="Escribe tu pregunta…" value={input}
          onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit(input)} />
        <button className="btn-primary h-11 w-11 p-0" disabled={!input.trim() || send.isPending} onClick={() => submit(input)}>
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
