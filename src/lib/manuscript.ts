import type { BookFile, Project } from "@/lib/types";

// Concatena los capítulos ordenados (por frontmatter `order` o por path) en un
// único Markdown — acción "Generar manuscrito" de la spec (sección 3.3).
export function buildManuscript(project: Project, files: BookFile[]): string {
  const chapters = files
    .filter((f) => f.path.startsWith("chapters/"))
    .sort(
      (a, b) =>
        (a.order ?? 999) - (b.order ?? 999) || a.path.localeCompare(b.path),
    );

  const parts = [`# ${project.title}\n`];
  for (const ch of chapters) {
    const body = ch.content.replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
    parts.push(body);
  }
  return parts.join("\n\n---\n\n");
}

export function download(filename: string, content: string, mime = "text/markdown") {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
