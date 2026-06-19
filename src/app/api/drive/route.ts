import { NextRequest, NextResponse } from "next/server";
import {
  createRootFolder,
  listFolders,
  pullMarkdown,
  pushMarkdown,
} from "@/lib/google";

export const runtime = "nodejs";

function getToken(req: NextRequest): string | null {
  return req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
}

// GET: lista carpetas para elegir/crear la raíz del proyecto.
export async function GET(req: NextRequest) {
  const token = getToken(req);
  if (!token)
    return NextResponse.json({ error: "Falta el access token de Google" }, { status: 401 });
  try {
    const folders = await listFolders(token);
    return NextResponse.json({ folders });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Error" },
      { status: 502 },
    );
  }
}

// POST: acciones create | pull | push.
export async function POST(req: NextRequest) {
  const token = getToken(req);
  if (!token)
    return NextResponse.json({ error: "Falta el access token de Google" }, { status: 401 });

  const body = (await req.json()) as {
    action: "create" | "pull" | "push";
    name?: string;
    folderId?: string;
    files?: { path: string; content: string }[];
  };

  try {
    if (body.action === "create") {
      const id = await createRootFolder(token, body.name || "Libro");
      return NextResponse.json({ folderId: id });
    }
    if (body.action === "pull") {
      if (!body.folderId) throw new Error("Falta folderId");
      const files = await pullMarkdown(token, body.folderId);
      return NextResponse.json({ files });
    }
    if (body.action === "push") {
      if (!body.folderId) throw new Error("Falta folderId");
      const count = await pushMarkdown(token, body.folderId, body.files ?? []);
      return NextResponse.json({ count });
    }
    return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Error" },
      { status: 502 },
    );
  }
}
