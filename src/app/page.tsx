"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { slugify } from "@/lib/markdown";
import type { FileType } from "@/lib/types";
import FileTree from "@/components/FileTree";
import Editor from "@/components/Editor";
import AgentPanel from "@/components/AgentPanel";
import GraphView from "@/components/GraphView";
import SettingsModal from "@/components/SettingsModal";
import GithubModal from "@/components/GithubModal";
import DriveModal from "@/components/DriveModal";
import ExportModal from "@/components/ExportModal";
import DiffModal from "@/components/DiffModal";
import AuthButton from "@/components/AuthButton";
import {
  IconBook,
  IconCloud,
  IconDownload,
  IconGithub,
  IconGraph,
  IconPlus,
  IconSettings,
} from "@/components/icons";

export default function Home() {
  const store = useStore();
  const {
    hydrated,
    projects,
    createProject,
    deleteProject,
    projectFiles,
    createFile,
    updateFile,
    deleteFile,
  } = store;

  const [projectId, setProjectId] = useState<string | null>(null);
  const [fileId, setFileId] = useState<string | null>(null);
  const [tab, setTab] = useState<"editor" | "graph">("editor");
  const [attached, setAttached] = useState<Set<string>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [showGithub, setShowGithub] = useState(false);
  const [showDrive, setShowDrive] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [proposal, setProposal] = useState<string | null>(null);

  const project = projects.find((p) => p.id === projectId) ?? null;
  const files = useMemo(
    () => (projectId ? projectFiles(projectId) : []),
    [projectId, projectFiles],
  );
  const activeFile = files.find((f) => f.id === fileId) ?? null;
  const attachedFiles = files.filter((f) => attached.has(f.id));

  useEffect(() => {
    if (project && !fileId) {
      const first = projectFiles(project.id).find((f) =>
        f.path.startsWith("chapters/"),
      );
      if (first) setFileId(first.id);
    }
  }, [project, fileId, projectFiles]);

  if (!hydrated) {
    return (
      <div className="flex h-screen items-center justify-center text-[var(--muted)]">
        Cargando Libro Studio…
      </div>
    );
  }

  // ---------- Dashboard (sin proyecto seleccionado) ----------
  if (!project) {
    return (
      <div className="min-h-screen">
        <div className="mx-auto max-w-4xl px-6 py-16">
          <div className="mb-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent)] text-white">
                <IconBook size={22} />
              </span>
              <div>
                <h1 className="text-2xl font-bold">Libro Studio</h1>
                <p className="text-sm text-[var(--muted)]">
                  Escritura de libros con IA, grafo de notas y sincronización
                  con GitHub.
                </p>
              </div>
            </div>
            <AuthButton />
          </div>

          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Tus proyectos</h2>
            <button
              onClick={() => {
                const title = window.prompt("Título del libro:", "Mi novela");
                if (title) {
                  const p = createProject(title.trim());
                  setProjectId(p.id);
                  setFileId(null);
                }
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <IconPlus size={16} /> Nuevo proyecto
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] p-12 text-center text-[var(--muted)]">
              Aún no tienes proyectos. Crea el primero para empezar a escribir.
              <br />
              Se generará una estructura de biblia, personajes, lugares y
              capítulos.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.map((p) => {
                const pf = projectFiles(p.id);
                const words = pf.reduce((s, f) => s + f.wordCount, 0);
                return (
                  <div
                    key={p.id}
                    className="group rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5 transition hover:border-[var(--accent)]"
                  >
                    <button
                      onClick={() => {
                        setProjectId(p.id);
                        setFileId(null);
                        setAttached(new Set());
                      }}
                      className="block w-full text-left"
                    >
                      <div className="mb-1 text-lg font-semibold">{p.title}</div>
                      <div className="text-xs text-[var(--muted)]">
                        {pf.length} archivos · {words} palabras ·{" "}
                        {p.storageMode === "github"
                          ? `GitHub (${p.githubRepoFullName})`
                          : "local"}
                      </div>
                    </button>
                    <div className="mt-3 flex justify-end">
                      <button
                        onClick={() => {
                          if (
                            window.confirm(`¿Eliminar el proyecto "${p.title}"?`)
                          )
                            deleteProject(p.id);
                        }}
                        className="text-xs text-[var(--muted)] opacity-0 transition hover:text-[var(--danger)] group-hover:opacity-100"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              onClick={() => setShowSettings(true)}
              className="text-sm text-[var(--muted)] hover:text-[var(--text)]"
            >
              ⚙ Configurar claves de IA y GitHub
            </button>
          </div>
        </div>
        {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      </div>
    );
  }

  // ---------- Workspace ----------
  function handleCreate(folder: string) {
    if (!project) return;
    const name = window.prompt(
      `Nombre del archivo en ${folder || "raíz"} (sin .md):`,
    );
    if (!name) return;
    const typeByFolder: Record<string, FileType> = {
      biblia: "bible",
      characters: "character",
      locations: "location",
      chapters: "chapter",
      sources: "source",
    };
    const path = `${folder ? folder + "/" : ""}${slugify(name)}.md`;
    const f = createFile(
      project.id,
      path,
      typeByFolder[folder] ?? "note",
      name,
      `# ${name}\n\n`,
    );
    setFileId(f.id);
    setTab("editor");
  }

  const totalWords = files.reduce((s, f) => s + f.wordCount, 0);

  return (
    <div className="flex h-screen flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--panel)] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setProjectId(null);
              setFileId(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--panel-2)]"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--accent)] text-white">
              <IconBook size={15} />
            </span>
            <span className="text-sm font-semibold">{project.title}</span>
          </button>
          <span className="text-xs text-[var(--muted)]">
            {totalWords} palabras
          </span>
        </div>

        <div className="flex items-center gap-1">
          <div className="mr-2 flex gap-1 rounded-lg bg-[var(--panel-2)] p-1 text-xs">
            <button
              onClick={() => setTab("editor")}
              className={`rounded-md px-3 py-1 ${
                tab === "editor"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--muted)]"
              }`}
            >
              Editor
            </button>
            <button
              onClick={() => setTab("graph")}
              className={`flex items-center gap-1 rounded-md px-3 py-1 ${
                tab === "graph"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--muted)]"
              }`}
            >
              <IconGraph size={14} /> Grafo
            </button>
          </div>
          <button
            title="Exportar manuscrito (MD / DOCX / EPUB)"
            onClick={() => setShowExport(true)}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
          >
            <IconDownload size={18} />
          </button>
          <button
            title="GitHub"
            onClick={() => setShowGithub(true)}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
          >
            <IconGithub size={18} />
          </button>
          <button
            title="Google Drive"
            onClick={() => setShowDrive(true)}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
          >
            <IconCloud size={18} />
          </button>
          <button
            title="Ajustes"
            onClick={() => setShowSettings(true)}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
          >
            <IconSettings size={18} />
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        <aside className="w-64 shrink-0 overflow-auto border-r border-[var(--border)] bg-[var(--panel)]">
          <FileTree
            files={files}
            activeId={fileId ?? undefined}
            attachedIds={attached}
            onSelect={(id) => {
              setFileId(id);
              setTab("editor");
            }}
            onToggleAttach={(id) =>
              setAttached((s) => {
                const n = new Set(s);
                n.has(id) ? n.delete(id) : n.add(id);
                return n;
              })
            }
            onCreate={handleCreate}
            onDelete={(id) => {
              if (window.confirm("¿Eliminar este archivo?")) {
                deleteFile(id);
                if (fileId === id) setFileId(null);
              }
            }}
          />
        </aside>

        <main className="min-w-0 flex-1">
          {tab === "graph" ? (
            <GraphView
              files={files}
              onOpen={(id) => {
                setFileId(id);
                setTab("editor");
              }}
            />
          ) : activeFile ? (
            <Editor
              key={activeFile.id}
              file={activeFile}
              onChange={(content) => updateFile(activeFile.id, { content })}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
              Selecciona un archivo en la barra lateral.
            </div>
          )}
        </main>

        <aside className="w-80 shrink-0 border-l border-[var(--border)]">
          <AgentPanel
            project={project}
            attachedFiles={attachedFiles}
            onApply={(content) => {
              if (activeFile) setProposal(content);
            }}
          />
        </aside>
      </div>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showGithub && (
        <GithubModal
          project={project}
          files={files}
          onClose={() => setShowGithub(false)}
        />
      )}
      {showDrive && (
        <DriveModal
          project={project}
          files={files}
          onClose={() => setShowDrive(false)}
        />
      )}
      {showExport && (
        <ExportModal
          project={project}
          files={files}
          onClose={() => setShowExport(false)}
        />
      )}
      {proposal !== null && activeFile && (
        <DiffModal
          fileTitle={activeFile.title}
          current={activeFile.content}
          proposed={proposal}
          onApply={() => {
            updateFile(activeFile.id, { content: proposal });
            setProposal(null);
          }}
          onSaveVersion={() => {
            const base = activeFile.path.replace(/\.md$/, "");
            let n = 2;
            while (files.some((f) => f.path === `${base}.v${n}.md`)) n++;
            const f = createFile(
              project.id,
              `${base}.v${n}.md`,
              activeFile.type,
              `${activeFile.title} (v${n})`,
              proposal,
            );
            setFileId(f.id);
            setProposal(null);
          }}
          onClose={() => setProposal(null)}
        />
      )}
    </div>
  );
}
