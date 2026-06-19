"use client";

import { useState } from "react";
import type { BookFile, Project } from "@/lib/types";
import { useStore } from "@/lib/store";
import Modal from "./Modal";

interface Repo {
  fullName: string;
  private: boolean;
  defaultBranch: string;
  description: string | null;
}

export default function GithubModal({
  project,
  files,
  onClose,
}: {
  project: Project;
  files: BookFile[];
  onClose: () => void;
}) {
  const { apiKeys, updateProject, importFiles } = useStore();
  const token = apiKeys.githubToken;
  const [repos, setRepos] = useState<Repo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const linked = project.githubRepoFullName;

  async function listRepos() {
    if (!token) return setError("Configura tu token de GitHub en Ajustes.");
    setBusy("list");
    setError(null);
    try {
      const res = await fetch("/api/github/repos", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRepos(data.repos);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  async function pull() {
    if (!token || !linked) return;
    setBusy("pull");
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/github/pull", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ repo: linked }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      importFiles(
        project.id,
        data.files.map((f: { path: string; content: string }) => ({
          path: f.path,
          content: f.content,
        })),
      );
      setStatus(`Importados ${data.files.length} archivos .md desde GitHub.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  async function push() {
    if (!token || !linked) return;
    setBusy("push");
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/github/push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          repo: linked,
          message: `Update desde Libro Studio (${new Date().toLocaleString()})`,
          files: files.map((f) => ({ path: f.path, content: f.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const ok = data.results.filter((r: { ok: boolean }) => r.ok).length;
      setStatus(`Commit hecho: ${ok}/${data.results.length} archivos subidos.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal title="Sincronización con GitHub" onClose={onClose} wide>
      {!token && (
        <div className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
          No hay token de GitHub. Añádelo en Ajustes (permiso <code>repo</code>).
        </div>
      )}

      {linked ? (
        <div className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--panel-2)] p-3">
          <div className="text-sm">
            Repositorio vinculado:{" "}
            <span className="font-mono text-[var(--accent-2)]">{linked}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={pull}
              disabled={!!busy}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--panel)] disabled:opacity-40"
            >
              {busy === "pull" ? "Descargando…" : "⬇ Pull (.md → app)"}
            </button>
            <button
              onClick={push}
              disabled={!!busy}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:opacity-40"
            >
              {busy === "push" ? "Subiendo…" : "⬆ Push (commit a GitHub)"}
            </button>
            <button
              onClick={() =>
                updateProject(project.id, {
                  githubRepoFullName: null,
                  storageMode: "local",
                })
              }
              className="rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--danger)]"
            >
              Desvincular
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-4">
          <button
            onClick={listRepos}
            disabled={!token || !!busy}
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:opacity-40"
          >
            {busy === "list" ? "Cargando…" : "Listar mis repositorios"}
          </button>
          <div className="mt-3 max-h-64 space-y-1 overflow-auto">
            {repos.map((r) => (
              <button
                key={r.fullName}
                onClick={() =>
                  updateProject(project.id, {
                    githubRepoFullName: r.fullName,
                    storageMode: "github",
                  })
                }
                className="flex w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-left text-sm hover:border-[var(--accent)]"
              >
                <span className="truncate font-mono">{r.fullName}</span>
                <span className="text-xs text-[var(--muted)]">
                  {r.private ? "privado" : "público"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {status && (
        <div className="rounded-lg border border-[var(--accent-2)]/40 bg-[var(--accent-2)]/10 px-3 py-2 text-sm text-[var(--accent-2)]">
          {status}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
    </Modal>
  );
}
