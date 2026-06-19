import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Lista los repos del usuario autenticado. El token (PAT o provider_token de
// Supabase OAuth) se envía en la cabecera Authorization.
export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Falta el token de GitHub" }, { status: 401 });
  }

  const res = await fetch(
    "https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator",
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  if (!res.ok) {
    const txt = await res.text();
    return NextResponse.json(
      { error: `GitHub respondió ${res.status}: ${txt.slice(0, 200)}` },
      { status: res.status },
    );
  }

  const repos = (await res.json()) as Array<{
    full_name: string;
    private: boolean;
    default_branch: string;
    description: string | null;
    updated_at: string;
  }>;

  return NextResponse.json({
    repos: repos.map((r) => ({
      fullName: r.full_name,
      private: r.private,
      defaultBranch: r.default_branch,
      description: r.description,
      updatedAt: r.updated_at,
    })),
  });
}
