// Helpers servidor para Google Drive API v3. El access token (OAuth) se recibe
// por petición. Drive no tiene rutas: la jerarquía se modela con `parents`.

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
}

const FOLDER_MIME = "application/vnd.google-apps.folder";

export async function listFolders(token: string): Promise<DriveFile[]> {
  const q = encodeURIComponent(
    `mimeType='${FOLDER_MIME}' and trashed=false`,
  );
  const res = await fetch(
    `${API}/files?q=${q}&fields=files(id,name,mimeType)&pageSize=100&orderBy=name`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { files: DriveFile[] };
  return data.files ?? [];
}

async function listChildren(
  token: string,
  parentId: string,
): Promise<DriveFile[]> {
  const q = encodeURIComponent(`'${parentId}' in parents and trashed=false`);
  const res = await fetch(
    `${API}/files?q=${q}&fields=files(id,name,mimeType)&pageSize=1000`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { files: DriveFile[] };
  return data.files ?? [];
}

async function readFile(token: string, id: string): Promise<string> {
  const res = await fetch(`${API}/files/${id}?alt=media`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error(`Drive read ${res.status}`);
  return res.text();
}

// Recorre el árbol desde la carpeta raíz y devuelve todos los .md con su ruta relativa.
export async function pullMarkdown(
  token: string,
  rootId: string,
): Promise<{ path: string; content: string }[]> {
  const out: { path: string; content: string }[] = [];
  const queue: { id: string; prefix: string }[] = [{ id: rootId, prefix: "" }];
  let guard = 0;
  while (queue.length && guard++ < 500) {
    const { id, prefix } = queue.shift()!;
    const children = await listChildren(token, id);
    for (const c of children) {
      if (c.mimeType === FOLDER_MIME) {
        queue.push({ id: c.id, prefix: `${prefix}${c.name}/` });
      } else if (c.name.endsWith(".md")) {
        const content = await readFile(token, c.id);
        out.push({ path: `${prefix}${c.name}`, content });
      }
    }
  }
  return out;
}

async function findChild(
  token: string,
  parentId: string,
  name: string,
): Promise<DriveFile | null> {
  const q = encodeURIComponent(
    `'${parentId}' in parents and name='${name.replace(/'/g, "\\'")}' and trashed=false`,
  );
  const res = await fetch(
    `${API}/files?q=${q}&fields=files(id,name,mimeType)`,
    { headers: authHeaders(token) },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { files: DriveFile[] };
  return data.files?.[0] ?? null;
}

export async function ensureFolder(
  token: string,
  name: string,
  parentId: string,
): Promise<string> {
  const existing = await findChild(token, parentId, name);
  if (existing && existing.mimeType === FOLDER_MIME) return existing.id;
  const res = await fetch(`${API}/files?fields=id`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  if (!res.ok) throw new Error(`Drive mkdir ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { id: string }).id;
}

export async function createRootFolder(
  token: string,
  name: string,
): Promise<string> {
  const res = await fetch(`${API}/files?fields=id`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME }),
  });
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { id: string }).id;
}

async function upsertFile(
  token: string,
  parentId: string,
  name: string,
  content: string,
): Promise<void> {
  const existing = await findChild(token, parentId, name);
  const boundary = "libro" + Math.random().toString(36).slice(2);
  const metadata = existing
    ? {}
    : { name, parents: [parentId], mimeType: "text/markdown" };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/markdown\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existing
    ? `${UPLOAD}/files/${existing.id}?uploadType=multipart`
    : `${UPLOAD}/files?uploadType=multipart`;

  const res = await fetch(url, {
    method: existing ? "PATCH" : "POST",
    headers: {
      ...authHeaders(token),
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`Drive upload ${res.status}: ${await res.text()}`);
}

// Sube archivos creando las subcarpetas necesarias a partir de la ruta.
export async function pushMarkdown(
  token: string,
  rootId: string,
  files: { path: string; content: string }[],
): Promise<number> {
  let ok = 0;
  const folderCache = new Map<string, string>();
  for (const f of files) {
    const segments = f.path.split("/");
    const name = segments.pop()!;
    let parent = rootId;
    let acc = "";
    for (const seg of segments) {
      acc += `/${seg}`;
      if (folderCache.has(acc)) {
        parent = folderCache.get(acc)!;
      } else {
        parent = await ensureFolder(token, seg, parent);
        folderCache.set(acc, parent);
      }
    }
    await upsertFile(token, parent, name, f.content);
    ok++;
  }
  return ok;
}
