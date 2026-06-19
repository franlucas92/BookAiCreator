"use client";

import { useMemo, useState } from "react";
import type { BookFile } from "@/lib/types";
import { IconFile, IconPlus, IconTrash } from "./icons";

const FOLDER_LABELS: Record<string, string> = {
  biblia: "Biblia",
  characters: "Personajes",
  locations: "Lugares",
  chapters: "Capítulos",
  sources: "Fuentes",
  "": "Raíz",
};

export default function FileTree({
  files,
  activeId,
  attachedIds,
  onSelect,
  onToggleAttach,
  onCreate,
  onDelete,
}: {
  files: BookFile[];
  activeId?: string;
  attachedIds: Set<string>;
  onSelect: (id: string) => void;
  onToggleAttach: (id: string) => void;
  onCreate: (folder: string) => void;
  onDelete: (id: string) => void;
}) {
  const grouped = useMemo(() => {
    const map = new Map<string, BookFile[]>();
    for (const f of files) {
      const folder = f.path.includes("/") ? f.path.split("/")[0] : "";
      if (!map.has(folder)) map.set(folder, []);
      map.get(folder)!.push(f);
    }
    for (const arr of map.values())
      arr.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.path.localeCompare(b.path));
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [files]);

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  return (
    <div className="flex flex-col gap-3 p-2">
      {grouped.map(([folder, items]) => {
        const isCol = collapsed.has(folder);
        return (
          <div key={folder}>
            <div className="group flex items-center justify-between px-2 py-1">
              <button
                onClick={() =>
                  setCollapsed((c) => {
                    const n = new Set(c);
                    n.has(folder) ? n.delete(folder) : n.add(folder);
                    return n;
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]"
              >
                <span className="inline-block w-3">{isCol ? "▸" : "▾"}</span>
                {FOLDER_LABELS[folder] ?? folder}
              </button>
              <button
                title="Nuevo archivo"
                onClick={() => onCreate(folder)}
                className="text-[var(--muted)] opacity-0 transition hover:text-[var(--accent)] group-hover:opacity-100"
              >
                <IconPlus size={14} />
              </button>
            </div>
            {!isCol && (
              <div className="mt-0.5 space-y-0.5">
                {items.map((f) => (
                  <div
                    key={f.id}
                    className={`group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition ${
                      activeId === f.id
                        ? "bg-[var(--panel-2)] text-[var(--text)]"
                        : "text-[var(--muted)] hover:bg-[var(--panel-2)]/60 hover:text-[var(--text)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={attachedIds.has(f.id)}
                      onChange={() => onToggleAttach(f.id)}
                      title="Adjuntar al contexto del agente"
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <button
                      onClick={() => onSelect(f.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <IconFile size={14} className="shrink-0 opacity-70" />
                      <span className="truncate">{f.title}</span>
                    </button>
                    <button
                      title="Eliminar"
                      onClick={() => onDelete(f.id)}
                      className="text-[var(--muted)] opacity-0 transition hover:text-[var(--danger)] group-hover:opacity-100"
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
