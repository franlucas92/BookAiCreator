import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import JSZip from "jszip";
import { marked } from "marked";
import type { BookFile, Project } from "@/lib/types";

// Devuelve los capítulos ordenados (por frontmatter `order` o por path).
export function orderedChapters(files: BookFile[]): BookFile[] {
  return files
    .filter((f) => f.path.startsWith("chapters/"))
    .sort(
      (a, b) =>
        (a.order ?? 999) - (b.order ?? 999) || a.path.localeCompare(b.path),
    );
}

function stripFrontmatter(content: string): string {
  return content.replace(/^---\n[\s\S]*?\n---\n?/, "");
}

function chapterTitle(file: BookFile): string {
  const body = stripFrontmatter(file.content).trim();
  const h1 = body.match(/^#\s+(.+)$/m);
  return (h1?.[1] ?? file.title).trim();
}

// ---------------------------------------------------------------------------
// DOCX
// ---------------------------------------------------------------------------

// Convierte negritas/cursivas básicas en TextRun.
function inlineRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) runs.push(new TextRun(text.slice(last, m.index)));
    if (m[2] !== undefined) runs.push(new TextRun({ text: m[2], bold: true }));
    else runs.push(new TextRun({ text: m[3] ?? m[4] ?? "", italics: true }));
    last = re.lastIndex;
  }
  if (last < text.length) runs.push(new TextRun(text.slice(last)));
  return runs.length ? runs : [new TextRun(text)];
}

function mdLineToParagraph(line: string): Paragraph | null {
  const trimmed = line.trimEnd();
  if (!trimmed.trim()) return new Paragraph({ text: "" });
  const h = trimmed.match(/^(#{1,3})\s+(.+)$/);
  if (h) {
    const level =
      h[1].length === 1
        ? HeadingLevel.HEADING_1
        : h[1].length === 2
          ? HeadingLevel.HEADING_2
          : HeadingLevel.HEADING_3;
    return new Paragraph({ heading: level, children: inlineRuns(h[2]) });
  }
  const bullet = trimmed.match(/^[-*]\s+(.+)$/);
  if (bullet) {
    return new Paragraph({ bullet: { level: 0 }, children: inlineRuns(bullet[1]) });
  }
  const quote = trimmed.match(/^>\s?(.*)$/);
  if (quote) {
    return new Paragraph({ children: inlineRuns(quote[1]), style: "IntenseQuote" });
  }
  return new Paragraph({ children: inlineRuns(trimmed) });
}

export async function buildDocxBlob(
  project: Project,
  files: BookFile[],
): Promise<Blob> {
  const chapters = orderedChapters(files);
  const children: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, text: project.title }),
    new Paragraph({ text: "" }),
  ];

  for (const ch of chapters) {
    children.push(
      new Paragraph({ heading: HeadingLevel.HEADING_1, text: chapterTitle(ch) }),
    );
    const body = stripFrontmatter(ch.content)
      .replace(/^#\s+.+$/m, "") // quita el H1 duplicado
      .trim();
    for (const line of body.split("\n")) {
      const p = mdLineToParagraph(line);
      if (p) children.push(p);
    }
    children.push(new Paragraph({ text: "", pageBreakBefore: false }));
  }

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBlob(doc);
}

// ---------------------------------------------------------------------------
// EPUB (EPUB 3, mínimo válido)
// ---------------------------------------------------------------------------

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function buildEpubBlob(
  project: Project,
  files: BookFile[],
): Promise<Blob> {
  const chapters = orderedChapters(files);
  const zip = new JSZip();
  const uid = `urn:uuid:${crypto.randomUUID()}`;

  // mimetype debe ir primero y sin comprimir
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  );

  const items: { id: string; href: string; title: string }[] = [];
  chapters.forEach((ch, i) => {
    const id = `chap${i + 1}`;
    const href = `${id}.xhtml`;
    const title = chapterTitle(ch);
    const body = stripFrontmatter(ch.content)
      .replace(/^#\s+.+$/m, "")
      .trim();
    const html = marked.parse(body, { async: false }) as string;
    zip.file(
      `OEBPS/${href}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es">
<head><meta charset="utf-8"/><title>${xmlEscape(title)}</title></head>
<body>
<h1>${xmlEscape(title)}</h1>
${html}
</body>
</html>`,
    );
    items.push({ id, href, title });
  });

  const manifest = items
    .map(
      (it) =>
        `    <item id="${it.id}" href="${it.href}" media-type="application/xhtml+xml"/>`,
    )
    .join("\n");
  const spine = items.map((it) => `    <itemref idref="${it.id}"/>`).join("\n");

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${uid}</dc:identifier>
    <dc:title>${xmlEscape(project.title)}</dc:title>
    <dc:language>es</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
${manifest}
  </manifest>
  <spine>
${spine}
  </spine>
</package>`,
  );

  const navItems = items
    .map((it) => `      <li><a href="${it.href}">${xmlEscape(it.title)}</a></li>`)
    .join("\n");
  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es">
<head><meta charset="utf-8"/><title>Índice</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Índice</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`,
  );

  return zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
