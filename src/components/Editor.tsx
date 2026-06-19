"use client";

import { useState } from "react";
import type { BookFile } from "@/lib/types";
import MarkdownPreview from "./MarkdownPreview";
import { IconEye } from "./icons";

export default function Editor({
  file,
  onChange,
}: {
  file: BookFile;
  onChange: (content: string) => void;
}) {
  const [mode, setMode] = useState<"edit" | "split" | "preview">("split");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{file.title}</div>
          <div className="truncate font-mono text-xs text-[var(--muted)]">
            {file.path} · {file.wordCount} palabras
          </div>
        </div>
        <div className="flex gap-1 rounded-lg bg-[var(--panel-2)] p-1 text-xs">
          {(["edit", "split", "preview"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === m
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {m === "edit" ? "Editar" : m === "split" ? "Dividido" : "Vista"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {mode !== "preview" && (
          <textarea
            value={file.content}
            onChange={(e) => onChange(e.target.value)}
            spellCheck
            className={`h-full resize-none bg-transparent p-5 font-mono text-[14px] leading-relaxed text-[var(--text)] outline-none ${
              mode === "split" ? "w-1/2 border-r border-[var(--border)]" : "w-full"
            }`}
            placeholder="Escribe en Markdown… usa [[nombre]] para enlazar notas."
          />
        )}
        {mode !== "edit" && (
          <div
            className={`h-full overflow-auto p-5 ${
              mode === "split" ? "w-1/2" : "mx-auto w-full max-w-3xl"
            }`}
          >
            {file.content.trim() ? (
              <MarkdownPreview content={file.content} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
                <IconEye className="mr-2" /> Vista previa vacía
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
