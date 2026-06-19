// Modelo de datos compartido entre la capa local (localStorage) y Supabase.
// La fuente de verdad del contenido puede ser local, GitHub o Drive (storage_mode).

export type StorageMode = "local" | "github" | "drive";

export type FileType =
  | "chapter"
  | "character"
  | "location"
  | "note"
  | "source"
  | "bible";

export type AIProvider = "deepseek" | "openai" | "google";

export interface BookFile {
  id: string;
  projectId: string;
  path: string; // p.ej. "chapters/01-prologue.md"
  type: FileType;
  title: string;
  content: string;
  lastCommitSha?: string | null;
  wordCount: number;
  order?: number; // para ordenar capítulos en el manuscrito
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  storageMode: StorageMode;
  githubRepoFullName?: string | null;
  driveFolderId?: string | null;
  defaultProvider: AIProvider;
  defaultModel: string;
  createdAt: string;
  updatedAt: string;
}

export interface RelationEdge {
  from: string; // file id
  to: string; // file id
  type: "mentions" | "is_part_of" | "in_same_arc" | "link";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  usage?: TokenUsage;
}

export interface TokenUsage {
  provider: AIProvider;
  model: string;
  promptTokens: number;
  completionTokens: number;
  inputCost: number;
  outputCost: number;
  totalCost: number;
}

export interface AIUsageLog extends TokenUsage {
  id: string;
  projectId: string;
  createdAt: string;
}

export interface ApiKeys {
  openai?: string;
  deepseek?: string;
  google?: string;
  githubToken?: string;
  googleAccessToken?: string; // OAuth de Google Drive (corto plazo, ~1h)
}
