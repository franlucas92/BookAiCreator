import type { BookFile, RelationEdge } from "@/lib/types";

export function countWords(text: string): number {
  const stripped = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~\-]/g, " ");
  const words = stripped.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

// Extrae enlaces tipo Obsidian: [[Nombre de nota]] o [[ruta/archivo]].
export function extractWikiLinks(content: string): string[] {
  const links: string[] = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const target = m[1].split("|")[0].trim();
    if (target) links.push(target);
  }
  return links;
}

// Construye las aristas del grafo a partir de los wikilinks de cada archivo.
export function buildRelations(files: BookFile[]): RelationEdge[] {
  const edges: RelationEdge[] = [];
  const byTitle = new Map<string, BookFile>();
  const byBaseName = new Map<string, BookFile>();
  for (const f of files) {
    byTitle.set(f.title.toLowerCase(), f);
    const base = f.path.split("/").pop()?.replace(/\.md$/, "") ?? f.path;
    byBaseName.set(base.toLowerCase(), f);
  }
  for (const f of files) {
    for (const link of extractWikiLinks(f.content)) {
      const key = link.toLowerCase().replace(/\.md$/, "");
      const target =
        byTitle.get(key) ||
        byBaseName.get(key) ||
        byBaseName.get(key.split("/").pop() ?? key);
      if (target && target.id !== f.id) {
        edges.push({ from: f.id, to: target.id, type: "link" });
      }
    }
  }
  return edges;
}

export function frontmatterOrder(content: string): number | undefined {
  const fm = content.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) return undefined;
  const orderLine = fm[1].match(/^order:\s*(\d+)/m);
  return orderLine ? parseInt(orderLine[1], 10) : undefined;
}
