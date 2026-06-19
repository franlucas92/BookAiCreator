import type { SupabaseClient } from "@supabase/supabase-js";
import type { AIUsageLog, BookFile, Project } from "@/lib/types";

// Mapeo entre el modelo local (camelCase) y las filas de Postgres (snake_case).

type ProjectRow = {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  storage_mode: Project["storageMode"];
  github_repo_full_name: string | null;
  drive_folder_id: string | null;
  default_provider: string;
  default_model: string;
  created_at: string;
  updated_at: string;
};

type FileRow = {
  id: string;
  project_id: string;
  path: string;
  type: BookFile["type"];
  title: string;
  content: string;
  last_commit_sha: string | null;
  word_count: number;
  order: number | null;
  updated_at: string;
};

function toProjectRow(p: Project, userId: string): ProjectRow {
  return {
    id: p.id,
    user_id: userId,
    title: p.title,
    slug: p.slug,
    storage_mode: p.storageMode,
    github_repo_full_name: p.githubRepoFullName ?? null,
    drive_folder_id: p.driveFolderId ?? null,
    default_provider: p.defaultProvider,
    default_model: p.defaultModel,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromProjectRow(r: ProjectRow): Project {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    storageMode: r.storage_mode,
    githubRepoFullName: r.github_repo_full_name,
    driveFolderId: r.drive_folder_id,
    defaultProvider: (r.default_provider as Project["defaultProvider"]) ?? "deepseek",
    defaultModel: r.default_model ?? "deepseek-chat",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toFileRow(f: BookFile): FileRow {
  return {
    id: f.id,
    project_id: f.projectId,
    path: f.path,
    type: f.type,
    title: f.title,
    content: f.content,
    last_commit_sha: f.lastCommitSha ?? null,
    word_count: f.wordCount,
    order: f.order ?? null,
    updated_at: f.updatedAt,
  };
}

function fromFileRow(r: FileRow): BookFile {
  return {
    id: r.id,
    projectId: r.project_id,
    path: r.path,
    type: r.type,
    title: r.title,
    content: r.content ?? "",
    lastCommitSha: r.last_commit_sha,
    wordCount: r.word_count ?? 0,
    order: r.order ?? undefined,
    updatedAt: r.updated_at,
  };
}

export async function loadAll(client: SupabaseClient, userId: string) {
  const [projectsRes, filesRes, usageRes] = await Promise.all([
    client.from("projects").select("*").eq("user_id", userId),
    client
      .from("files")
      .select("*, projects!inner(user_id)")
      .eq("projects.user_id", userId),
    client.from("ai_usage_logs").select("*").eq("user_id", userId),
  ]);

  const projects = (projectsRes.data ?? []).map((r) => fromProjectRow(r as ProjectRow));
  const files = (filesRes.data ?? []).map((r) => fromFileRow(r as FileRow));
  const usageLogs: AIUsageLog[] = (usageRes.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    projectId: (r.project_id as string) ?? "",
    provider: r.provider as AIUsageLog["provider"],
    model: r.model as string,
    promptTokens: (r.prompt_tokens as number) ?? 0,
    completionTokens: (r.completion_tokens as number) ?? 0,
    inputCost: Number(r.input_cost ?? 0),
    outputCost: Number(r.output_cost ?? 0),
    totalCost: Number(r.total_cost ?? 0),
    createdAt: r.created_at as string,
  }));

  return { projects, files, usageLogs };
}

// Sincronización completa: sube lo local y elimina en la nube lo que ya no existe.
export async function reconcile(
  client: SupabaseClient,
  userId: string,
  data: { projects: Project[]; files: BookFile[]; usageLogs: AIUsageLog[] },
) {
  // Proyectos
  const cloudProjects = await client
    .from("projects")
    .select("id")
    .eq("user_id", userId);
  const localProjectIds = new Set(data.projects.map((p) => p.id));
  const toDeleteProjects = (cloudProjects.data ?? [])
    .map((r: { id: string }) => r.id)
    .filter((id) => !localProjectIds.has(id));

  if (data.projects.length) {
    await client
      .from("projects")
      .upsert(data.projects.map((p) => toProjectRow(p, userId)));
  }
  // Archivos (upsert antes de borrar proyectos por FK)
  if (data.files.length) {
    await client.from("files").upsert(data.files.map(toFileRow));
  }
  // Borrar archivos huérfanos
  const cloudFiles = await client
    .from("files")
    .select("id, projects!inner(user_id)")
    .eq("projects.user_id", userId);
  const localFileIds = new Set(data.files.map((f) => f.id));
  const toDeleteFiles = (cloudFiles.data ?? [])
    .map((r: { id: string }) => r.id)
    .filter((id) => !localFileIds.has(id));
  if (toDeleteFiles.length) {
    await client.from("files").delete().in("id", toDeleteFiles);
  }
  if (toDeleteProjects.length) {
    await client.from("projects").delete().in("id", toDeleteProjects);
  }

  // Logs de uso (append-only)
  if (data.usageLogs.length) {
    await client.from("ai_usage_logs").upsert(
      data.usageLogs.map((u) => ({
        id: u.id,
        user_id: userId,
        project_id: u.projectId || null,
        provider: u.provider,
        model: u.model,
        prompt_tokens: u.promptTokens,
        completion_tokens: u.completionTokens,
        input_cost: u.inputCost,
        output_cost: u.outputCost,
        total_cost: u.totalCost,
        created_at: u.createdAt,
      })),
    );
  }
}
