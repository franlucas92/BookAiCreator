import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Descarga todos los archivos .md de un repo usando el árbol de git + blobs.
export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Falta el token de GitHub" }, { status: 401 });
  }

  const { repo, branch } = (await req.json()) as {
    repo: string;
    branch?: string;
  };
  if (!repo) {
    return NextResponse.json({ error: "Falta el repo" }, { status: 400 });
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const ref = branch || "HEAD";
  const treeRes = await fetch(
    `https://api.github.com/repos/${repo}/git/trees/${ref}?recursive=1`,
    { headers },
  );
  if (!treeRes.ok) {
    const txt = await treeRes.text();
    return NextResponse.json(
      { error: `No se pudo leer el árbol: ${txt.slice(0, 200)}` },
      { status: treeRes.status },
    );
  }

  const tree = (await treeRes.json()) as {
    tree: Array<{ path: string; type: string; sha: string }>;
  };

  const mdFiles = tree.tree.filter(
    (t) => t.type === "blob" && t.path.endsWith(".md"),
  );

  const files: { path: string; content: string; sha: string }[] = [];
  // Limitar para no saturar (los proyectos de libro suelen ser pequeños).
  for (const f of mdFiles.slice(0, 200)) {
    const blobRes = await fetch(
      `https://api.github.com/repos/${repo}/git/blobs/${f.sha}`,
      { headers },
    );
    if (!blobRes.ok) continue;
    const blob = (await blobRes.json()) as { content: string; encoding: string };
    const content =
      blob.encoding === "base64"
        ? Buffer.from(blob.content, "base64").toString("utf-8")
        : blob.content;
    files.push({ path: f.path, content, sha: f.sha });
  }

  return NextResponse.json({ files });
}
