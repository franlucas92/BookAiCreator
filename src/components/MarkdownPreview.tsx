"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Convierte la sintaxis [[wikilink]] de Obsidian en un span resaltado,
// ya que no es Markdown estándar.
function renderWikiLinks(text: string): string {
  return text.replace(/\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
    const label = inner.split("|").pop()?.trim() ?? inner;
    return `\`↪ ${label}\``;
  });
}

export default function MarkdownPreview({ content }: { content: string }) {
  // Elimina el frontmatter del preview.
  const body = content.replace(/^---\n[\s\S]*?\n---\n?/, "");
  return (
    <div className="prose-book max-w-none text-[15px]">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {renderWikiLinks(body)}
      </ReactMarkdown>
    </div>
  );
}
