import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Crea/actualiza uno o varios archivos vía Contents API (PUT con base64).
export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Falta el token de GitHub" }, { status: 401 });
  }

  const { repo, branch, message, files } = (await req.json()) as {
    repo: string;
    branch?: string;
    message?: string;
    files: { path: string; content: string }[];
  };

  if (!repo || !files?.length) {
    return NextResponse.json(
      { error: "Faltan repo o archivos" },
      { status: 400 },
    );
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };

  const results: { path: string; ok: boolean; sha?: string; error?: string }[] =
    [];

  for (const file of files) {
    // Obtener SHA actual si existe (para actualizar sin conflicto).
    let sha: string | undefined;
    const getRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(
        file.path,
      ).replace(/%2F/g, "/")}${branch ? `?ref=${branch}` : ""}`,
      { headers },
    );
    if (getRes.ok) {
      const existing = (await getRes.json()) as { sha?: string };
      sha = existing.sha;
    }

    const putRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(
        file.path,
      ).replace(/%2F/g, "/")}`,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: message || `Update ${file.path}`,
          content: Buffer.from(file.content, "utf-8").toString("base64"),
          branch: branch || undefined,
          sha,
        }),
      },
    );

    if (putRes.ok) {
      const data = (await putRes.json()) as { content?: { sha?: string } };
      results.push({ path: file.path, ok: true, sha: data.content?.sha });
    } else {
      const txt = await putRes.text();
      results.push({ path: file.path, ok: false, error: txt.slice(0, 160) });
    }
  }

  return NextResponse.json({ results });
}
