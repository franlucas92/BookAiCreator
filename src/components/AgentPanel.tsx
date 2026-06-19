"use client";

import { useMemo, useRef, useState } from "react";
import type { BookFile, ChatMessage, Project } from "@/lib/types";
import { useStore } from "@/lib/store";
import { MODELS, computeCost, getModel, PROVIDER_LABELS } from "@/lib/ai/models";
import { getPreset, PRESETS, SYSTEM_PROMPT } from "@/lib/ai/presets";
import { IconSend, IconSparkles } from "./icons";

function fmtUSD(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return `$${n.toFixed(5)}`;
  return `$${n.toFixed(4)}`;
}

export default function AgentPanel({
  project,
  attachedFiles,
  onApply,
}: {
  project: Project;
  attachedFiles: BookFile[];
  onApply: (content: string) => void;
}) {
  const { apiKeys, logUsage, usageLogs, updateProject } = useStore();
  const [model, setModel] = useState(project.defaultModel);
  const [preset, setPreset] = useState("free");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const projectCost = useMemo(
    () =>
      usageLogs
        .filter((u) => u.projectId === project.id)
        .reduce((s, u) => s + u.totalCost, 0),
    [usageLogs, project.id],
  );

  function buildContext(): string {
    if (!attachedFiles.length) return "";
    return (
      "\n\n# Archivos adjuntos como contexto\n\n" +
      attachedFiles
        .map((f) => `## ${f.path}\n\n${f.content}`)
        .join("\n\n---\n\n")
    );
  }

  async function send() {
    const m = getModel(model);
    if (!m) return;
    const key = apiKeys[m.provider];
    if (!key) {
      setError(
        `Falta la API key de ${PROVIDER_LABELS[m.provider]}. Configúrala en Ajustes.`,
      );
      return;
    }
    if (!input.trim()) return;

    const instruction = getPreset(preset).buildPrompt(input.trim());
    const userContent = instruction + buildContext();

    const userMsg: ChatMessage = {
      id: Math.random().toString(36).slice(2),
      role: "user",
      content: input.trim(),
      createdAt: new Date().toISOString(),
    };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: m.provider,
          model: m.id,
          apiKey: key,
          system: SYSTEM_PROMPT,
          messages: [
            ...messages.map((x) => ({ role: x.role, content: x.content })),
            { role: "user", content: userContent },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error en la llamada");

      const cost = computeCost(m, data.promptTokens, data.completionTokens);
      const usage = {
        provider: m.provider,
        model: m.id,
        promptTokens: data.promptTokens,
        completionTokens: data.completionTokens,
        ...cost,
      };
      logUsage(project.id, usage);

      const assistantMsg: ChatMessage = {
        id: Math.random().toString(36).slice(2),
        role: "assistant",
        content: data.content,
        createdAt: new Date().toISOString(),
        usage,
      };
      setMessages([...history, assistantMsg]);
      setTimeout(
        () => scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight),
        50,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-[var(--panel)]">
      <div className="border-b border-[var(--border)] p-3">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <IconSparkles size={16} className="text-[var(--accent)]" /> Agente
        </div>
        <div className="grid grid-cols-1 gap-2">
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              const mm = getModel(e.target.value);
              if (mm)
                updateProject(project.id, {
                  defaultModel: mm.id,
                  defaultProvider: mm.provider,
                });
            }}
            className="rounded-md border border-[var(--border)] bg-[var(--panel-2)] px-2 py-1.5 text-xs"
          >
            {MODELS.map((mm) => (
              <option key={mm.id} value={mm.id}>
                {PROVIDER_LABELS[mm.provider]} · {mm.label}
              </option>
            ))}
          </select>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--panel-2)] px-2 py-1.5 text-xs"
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--muted)]">
          <span>
            {attachedFiles.length} archivo(s) en contexto
          </span>
          <span>Coste proyecto: {fmtUSD(projectCost)}</span>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-auto p-3">
        {messages.length === 0 && (
          <div className="mt-6 text-center text-xs text-[var(--muted)]">
            Adjunta archivos con las casillas del árbol y escribe una instrucción.
            <br />
            Prueba un preset como “Reescribir escena”.
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-lg p-2.5 text-[13px] leading-relaxed ${
              msg.role === "user"
                ? "ml-6 bg-[var(--panel-2)]"
                : "mr-2 border border-[var(--border)] bg-[var(--bg-soft)]"
            }`}
          >
            <div className="whitespace-pre-wrap">{msg.content}</div>
            {msg.role === "assistant" && (
              <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2">
                {msg.usage && (
                  <span className="text-[10px] text-[var(--muted)]">
                    {msg.usage.promptTokens}+{msg.usage.completionTokens} tok ·{" "}
                    {fmtUSD(msg.usage.totalCost)}
                  </span>
                )}
                <button
                  onClick={() => onApply(msg.content)}
                  className="rounded-md bg-[var(--accent)] px-2 py-1 text-[11px] font-medium text-white hover:opacity-90"
                >
                  Aplicar al archivo
                </button>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-center text-xs text-[var(--muted)]">
            Generando…
          </div>
        )}
      </div>

      {error && (
        <div className="mx-3 mb-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="border-t border-[var(--border)] p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder="Instrucción para el agente…  (⌘/Ctrl + Enter)"
            className="flex-1 resize-none rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button
            onClick={send}
            disabled={loading}
            className="rounded-lg bg-[var(--accent)] p-2.5 text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <IconSend size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
