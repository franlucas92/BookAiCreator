"use client";

import { useState } from "react";
import type { BookFile, Project } from "@/lib/types";
import { useStore } from "@/lib/store";
import { buildManuscript, download } from "@/lib/manuscript";
import { buildDocxBlob, buildEpubBlob, downloadBlob, orderedChapters } from "@/lib/export";
import Modal from "./Modal";

export default function ExportModal({
  project,
  files,
  onClose,
}: {
  project: Project;
  files: BookFile[];
  onClose: () => void;
}) {
  const { apiKeys } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chapters = orderedChapters(files);
  const slug = project.slug || "manuscrito";

  async function run(kind: "md" | "docx" | "epub" | "github") {
    setBusy(kind);
    setError(null);
    setStatus(null);
    try {
      if (kind === "md") {
        download(`${slug}.md`, buildManuscript(project, files));
      } else if (kind === "docx") {
        downloadBlob(`${slug}.docx`, await buildDocxBlob(project, files));
      } else if (kind === "epub") {
        downloadBlob(`${slug}.epub`, await buildEpubBlob(project, files));
      } else if (kind === "github") {
        if (!apiKeys.githubToken) throw new Error("Falta el token de GitHub (Ajustes).");
        if (!project.githubRepoFullName)
          throw new Error("Vincula primero un repositorio en el panel de GitHub.");
        const res = await fetch("/api/github/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKeys.githubToken}`,
          },
          body: JSON.stringify({
            repo: project.githubRepoFullName,
            message: "Generar manuscrito (Libro Studio)",
            files: [
              { path: "exports/book-full.md", content: buildManuscript(project, files) },
            ],
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setStatus("Manuscrito commiteado en exports/book-full.md");
      }
      if (kind !== "github") setStatus("Descarga iniciada.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal title="Generar manuscrito" onClose={onClose}>
      <p className="mb-4 text-sm text-[var(--muted)]">
        Concatena los {chapters.length} capítulos ordenados de{" "}
        <code>chapters/</code> en un único documento.
      </p>

      <div className="space-y-2">
        {[
          { k: "md", label: "Markdown (.md)", desc: "Texto plano editable" },
          { k: "docx", label: "Word (.docx)", desc: "Documento con estilos" },
          { k: "epub", label: "EPUB (.epub)", desc: "Libro electrónico con índice" },
          {
            k: "github",
            label: "Commit a GitHub",
            desc: "Sube exports/book-full.md al repo vinculado",
          },
        ].map(({ k, label, desc }) => (
          <button
            key={k}
            disabled={!!busy}
            onClick={() => run(k as "md" | "docx" | "epub" | "github")}
            className="flex w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-4 py-3 text-left transition hover:border-[var(--accent)] disabled:opacity-40"
          >
            <div>
              <div className="text-sm font-medium">{label}</div>
              <div className="text-xs text-[var(--muted)]">{desc}</div>
            </div>
            <span className="text-xs text-[var(--accent-2)]">
              {busy === k ? "…" : "Exportar"}
            </span>
          </button>
        ))}
      </div>

      {status && (
        <div className="mt-4 rounded-lg border border-[var(--accent-2)]/40 bg-[var(--accent-2)]/10 px-3 py-2 text-sm text-[var(--accent-2)]">
          {status}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
    </Modal>
  );
}
