"use client";

import { useMemo } from "react";
import { diffStats, lineDiff } from "@/lib/diff";
import Modal from "./Modal";

// Vista previa de cambios propuestos por el agente (sección 7.2 de la spec):
// permite revisar el diff antes de aplicar sobre el archivo real, crear una
// nueva versión o descartar.
export default function DiffModal({
  fileTitle,
  current,
  proposed,
  onApply,
  onSaveVersion,
  onClose,
}: {
  fileTitle: string;
  current: string;
  proposed: string;
  onApply: () => void;
  onSaveVersion: () => void;
  onClose: () => void;
}) {
  const ops = useMemo(() => lineDiff(current, proposed), [current, proposed]);
  const stats = useMemo(() => diffStats(ops), [ops]);

  return (
    <Modal title={`Cambios propuestos · ${fileTitle}`} onClose={onClose} wide>
      <div className="mb-3 flex items-center gap-3 text-xs">
        <span className="text-[var(--accent-2)]">+{stats.added} añadidas</span>
        <span className="text-[var(--danger)]">−{stats.removed} eliminadas</span>
      </div>

      <div className="max-h-[50vh] overflow-auto rounded-lg border border-[var(--border)] bg-[var(--bg-soft)] font-mono text-[12.5px] leading-relaxed">
        {ops.map((op, i) => (
          <div
            key={i}
            className={
              op.type === "add"
                ? "bg-[var(--accent-2)]/12 text-[var(--accent-2)]"
                : op.type === "remove"
                  ? "bg-[var(--danger)]/12 text-[var(--danger)]"
                  : "text-[var(--muted)]"
            }
          >
            <span className="inline-block w-5 select-none text-center opacity-60">
              {op.type === "add" ? "+" : op.type === "remove" ? "−" : " "}
            </span>
            <span className="whitespace-pre-wrap">{op.line || "\u00A0"}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--text)]"
        >
          Descartar
        </button>
        <button
          onClick={onSaveVersion}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--panel-2)]"
        >
          Guardar como nueva versión
        </button>
        <button
          onClick={onApply}
          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          Aplicar al archivo
        </button>
      </div>
    </Modal>
  );
}
