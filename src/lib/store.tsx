"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AIUsageLog,
  ApiKeys,
  BookFile,
  FileType,
  Project,
  StorageMode,
  TokenUsage,
} from "@/lib/types";
import { PROJECT_TEMPLATE } from "@/lib/templates";
import { countWords, frontmatterOrder, slugify } from "@/lib/markdown";

const LS = {
  projects: "libro.projects",
  files: "libro.files",
  keys: "libro.apiKeys",
  usage: "libro.usage",
};

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback (entornos antiguos): UUID v4 pseudoaleatorio.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota o modo privado: ignorar */
  }
}

interface StoreValue {
  hydrated: boolean;
  projects: Project[];
  files: BookFile[];
  apiKeys: ApiKeys;
  usageLogs: AIUsageLog[];
  cloudSyncing: boolean;
  setCloudSyncing: (v: boolean) => void;
  mergeCloud: (data: {
    projects: Project[];
    files: BookFile[];
    usageLogs: AIUsageLog[];
  }) => void;
  createProject: (title: string, storageMode?: StorageMode) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  projectFiles: (projectId: string) => BookFile[];
  createFile: (
    projectId: string,
    path: string,
    type: FileType,
    title?: string,
    content?: string,
  ) => BookFile;
  updateFile: (id: string, patch: Partial<BookFile>) => void;
  deleteFile: (id: string) => void;
  setApiKeys: (patch: Partial<ApiKeys>) => void;
  logUsage: (projectId: string, usage: TokenUsage) => void;
  importFiles: (
    projectId: string,
    incoming: { path: string; content: string }[],
  ) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function inferType(path: string): FileType {
  if (path.startsWith("chapters/")) return "chapter";
  if (path.startsWith("characters/")) return "character";
  if (path.startsWith("locations/")) return "location";
  if (path.startsWith("sources/")) return "source";
  if (path.startsWith("biblia/")) return "bible";
  return "note";
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [files, setFiles] = useState<BookFile[]>([]);
  const [apiKeys, setKeys] = useState<ApiKeys>({});
  const [usageLogs, setUsage] = useState<AIUsageLog[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  useEffect(() => {
    setProjects(load<Project[]>(LS.projects, []));
    setFiles(load<BookFile[]>(LS.files, []));
    setKeys(load<ApiKeys>(LS.keys, {}));
    setUsage(load<AIUsageLog[]>(LS.usage, []));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) save(LS.projects, projects);
  }, [projects, hydrated]);
  useEffect(() => {
    if (hydrated) save(LS.files, files);
  }, [files, hydrated]);
  useEffect(() => {
    if (hydrated) save(LS.keys, apiKeys);
  }, [apiKeys, hydrated]);
  useEffect(() => {
    if (hydrated) save(LS.usage, usageLogs);
  }, [usageLogs, hydrated]);

  const createProject = useCallback(
    (title: string, storageMode: StorageMode = "local") => {
      const now = new Date().toISOString();
      const project: Project = {
        id: uid(),
        title,
        slug: slugify(title) || uid(),
        storageMode,
        defaultProvider: "deepseek",
        defaultModel: "deepseek-chat",
        createdAt: now,
        updatedAt: now,
      };
      const seeded: BookFile[] = PROJECT_TEMPLATE.map((t) => ({
        id: uid(),
        projectId: project.id,
        path: t.path,
        type: t.type,
        title: t.title,
        content: t.content,
        wordCount: countWords(t.content),
        order: frontmatterOrder(t.content),
        updatedAt: now,
      }));
      setProjects((p) => [...p, project]);
      setFiles((f) => [...f, ...seeded]);
      return project;
    },
    [],
  );

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    setProjects((ps) =>
      ps.map((p) =>
        p.id === id
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p,
      ),
    );
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((ps) => ps.filter((p) => p.id !== id));
    setFiles((fs) => fs.filter((f) => f.projectId !== id));
  }, []);

  const projectFiles = useCallback(
    (projectId: string) => files.filter((f) => f.projectId === projectId),
    [files],
  );

  const createFile = useCallback(
    (
      projectId: string,
      path: string,
      type: FileType,
      title?: string,
      content = "",
    ) => {
      const now = new Date().toISOString();
      const file: BookFile = {
        id: uid(),
        projectId,
        path,
        type,
        title: title || path.split("/").pop()?.replace(/\.md$/, "") || path,
        content,
        wordCount: countWords(content),
        order: frontmatterOrder(content),
        updatedAt: now,
      };
      setFiles((f) => [...f, file]);
      return file;
    },
    [],
  );

  const updateFile = useCallback((id: string, patch: Partial<BookFile>) => {
    setFiles((fs) =>
      fs.map((f) => {
        if (f.id !== id) return f;
        const next = { ...f, ...patch, updatedAt: new Date().toISOString() };
        if (patch.content !== undefined) {
          next.wordCount = countWords(patch.content);
          next.order = frontmatterOrder(patch.content) ?? next.order;
        }
        return next;
      }),
    );
  }, []);

  const deleteFile = useCallback((id: string) => {
    setFiles((fs) => fs.filter((f) => f.id !== id));
  }, []);

  const setApiKeys = useCallback((patch: Partial<ApiKeys>) => {
    setKeys((k) => ({ ...k, ...patch }));
  }, []);

  const logUsage = useCallback((projectId: string, usage: TokenUsage) => {
    const log: AIUsageLog = {
      ...usage,
      id: uid(),
      projectId,
      createdAt: new Date().toISOString(),
    };
    setUsage((u) => [log, ...u]);
  }, []);

  const importFiles = useCallback(
    (projectId: string, incoming: { path: string; content: string }[]) => {
      const now = new Date().toISOString();
      setFiles((fs) => {
        const next = [...fs];
        for (const item of incoming) {
          const idx = next.findIndex(
            (f) => f.projectId === projectId && f.path === item.path,
          );
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              content: item.content,
              wordCount: countWords(item.content),
              order: frontmatterOrder(item.content) ?? next[idx].order,
              updatedAt: now,
            };
          } else {
            next.push({
              id: uid(),
              projectId,
              path: item.path,
              type: inferType(item.path),
              title:
                item.path.split("/").pop()?.replace(/\.md$/, "") || item.path,
              content: item.content,
              wordCount: countWords(item.content),
              order: frontmatterOrder(item.content),
              updatedAt: now,
            });
          }
        }
        return next;
      });
    },
    [],
  );

  const mergeCloud = useCallback(
    (data: {
      projects: Project[];
      files: BookFile[];
      usageLogs: AIUsageLog[];
    }) => {
      const mergeById = <T extends { id: string; updatedAt?: string }>(
        local: T[],
        cloud: T[],
      ): T[] => {
        const map = new Map(local.map((x) => [x.id, x]));
        for (const c of cloud) {
          const existing = map.get(c.id);
          if (
            !existing ||
            !existing.updatedAt ||
            !c.updatedAt ||
            c.updatedAt >= existing.updatedAt
          ) {
            map.set(c.id, c);
          }
        }
        return [...map.values()];
      };
      setProjects((p) => mergeById(p, data.projects));
      setFiles((f) => mergeById(f, data.files));
      setUsage((u) => {
        const map = new Map(u.map((x) => [x.id, x]));
        for (const c of data.usageLogs) if (!map.has(c.id)) map.set(c.id, c);
        return [...map.values()];
      });
    },
    [],
  );

  const value = useMemo<StoreValue>(
    () => ({
      hydrated,
      projects,
      files,
      apiKeys,
      usageLogs,
      cloudSyncing,
      setCloudSyncing,
      mergeCloud,
      createProject,
      updateProject,
      deleteProject,
      projectFiles,
      createFile,
      updateFile,
      deleteFile,
      setApiKeys,
      logUsage,
      importFiles,
    }),
    [
      hydrated,
      projects,
      files,
      apiKeys,
      usageLogs,
      cloudSyncing,
      mergeCloud,
      createProject,
      updateProject,
      deleteProject,
      projectFiles,
      createFile,
      updateFile,
      deleteFile,
      setApiKeys,
      logUsage,
      importFiles,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de <StoreProvider>");
  return ctx;
}
