"use client";

import { useState } from "react";
import type { BookFile, Project } from "@/lib/types";
import { useStore } from "@/lib/store";
import Modal from "./Modal";

interface Folder {
  id: string;
  name: string;
}

export default function DriveModal({
  project,
  files,
  onClose,
}: {
  project: Project;
  files: BookFile[];
  onClose: () => void;
}) {
  const { apiKeys, updateProject, importFiles } = useStore();
  const token = apiKeys.googleAccessToken;
  const [folders, setFolders] = useState<Folder[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const linked = project.driveFolderId;

  async function call(action: string, body: Record<string, unknown> = {}) {
    const res = await fetch("/api/drive", {
      method: action === "list" ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: action === "list" ? undefined : JSON.stringify({ action, ...body }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }

  async function listFolders() {
    if (!token) return setError("Configura tu access token de Google en Ajustes.");
    setBusy("list");
    setError(null);
    try {
      const data = await call("list");
      setFolders(data.folders);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  async function createFolder() {
    setBusy("create");
    setError(null);
    try {
      const data = await call("create", { name: project.title });
      updateProject(project.id, { driveFolderId: data.folderId, storageMode: "drive" });
      setStatus("Carpeta creada y vinculada en Drive.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  async function pull() {
    if (!linked) return;
    setBusy("pull");
    setError(null);
    setStatus(null);
    try {
      const data = await call("pull", { folderId: linked });
      importFiles(project.id, data.files);
      setStatus(`Importados ${data.files.length} archivos .md desde Drive.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  async function push() {
    if (!linked) return;
    setBusy("push");
    setError(null);
    setStatus(null);
    try {
      const data = await call("push", {
        folderId: linked,
        files: files.map((f) => ({ path: f.path, content: f.content })),
      });
      setStatus(`Subidos ${data.count} archivos a Drive.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal title="Sincronización con Google Drive" onClose={onClose} wide>
      {!token && (
        <div className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]">
          No hay access token de Google. Añádelo en Ajustes (scope{" "}
          <code>drive.file</code> o <code>drive</code>).
        </div>
      )}

      {linked ? (
        <div className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--panel-2)] p-3">
          <div className="text-sm">
            Carpeta vinculada:{" "}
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
              {busy === "push" ? "Subiendo…" : "⬆ Push (a Drive)"}
            </button>
            <button
              onClick={() =>
                updateProject(project.id, { driveFolderId: null, storageMode: "local" })
              }
              className="rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--danger)]"
            >
              Desvincular
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-4 space-y-3">
          <div className="flex gap-2">
            <button
              onClick={listFolders}
              disabled={!token || !!busy}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--panel-2)] disabled:opacity-40"
            >
              {busy === "list" ? "Cargando…" : "Listar carpetas"}
            </button>
            <button
              onClick={createFolder}
              disabled={!token || !!busy}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:opacity-40"
            >
              {busy === "create" ? "Creando…" : `Crear carpeta "${project.title}"`}
            </button>
          </div>
          <div className="max-h-56 space-y-1 overflow-auto">
            {folders.map((f) => (
              <button
                key={f.id}
                onClick={() =>
                  updateProject(project.id, {
                    driveFolderId: f.id,
                    storageMode: "drive",
                  })
                }
                className="flex w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-left text-sm hover:border-[var(--accent)]"
              >
                <span className="truncate">{f.name}</span>
                <span className="font-mono text-xs text-[var(--muted)]">
                  {f.id.slice(0, 8)}…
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
