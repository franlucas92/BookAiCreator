# Libro Studio

Entorno **todo‑en‑uno para escritura de libros** que combina lo mejor de un IDE con agente (tipo Cursor) y un gestor de notas con grafo (tipo Obsidian), con sincronización a GitHub y empaquetado móvil con Capacitor.

Construido con **Next.js (App Router) + React 19**, **Tailwind CSS v4**, **Supabase** (opcional) y **Capacitor**.

## ✨ Funcionalidades

- **Proyectos de libro** con estructura de biblia / personajes / lugares / capítulos / fuentes (se siembra automáticamente al crear un proyecto).
- **Editor Markdown** con vista previa en vivo (modos editar / dividido / vista) y conteo de palabras.
- **Agente de IA multi‑proveedor** (DeepSeek, OpenAI, Gemini) con:
  - Presets de escritura (reescribir escena, checklist de coherencia, variantes de diálogo, esquema de capítulo, resumen para la biblia).
  - Adjuntar archivos del proyecto como contexto (casillas en el árbol).
  - **Cálculo de coste por consulta y acumulado** por proyecto.
  - Aplicar la respuesta directamente al archivo.
- **Grafo tipo Obsidian** generado a partir de enlaces `[[wikilink]]`, con simulación de fuerzas en canvas, filtros por tipo, zoom/pan y clic para abrir.
- **Revisión de cambios (diff)**: antes de aplicar la salida del agente se muestra un diff línea a línea, con opción de aplicar, **guardar como nueva versión** (`archivo.v2.md`) o descartar.
- **Sincronización con GitHub**: listar repos, vincular, *pull* de `.md` y *push* (commits vía Contents API).
- **Sincronización con Google Drive**: crear/elegir carpeta raíz, *pull* y *push* de `.md` recreando la estructura de subcarpetas.
- **Generar manuscrito**: concatena los capítulos ordenados y exporta a **`.md`, `.docx` y `.epub`**, o lo commitea a GitHub (`exports/book-full.md`).
- **Cuentas y nube (Supabase)**: login con GitHub/Google, persistencia automática de proyectos, archivos y logs de coste en Postgres con sincronización bidireccional (pull al iniciar sesión + push reconciliado con debounce). RLS por usuario.
- **Local‑first**: todo funciona sin backend (datos en `localStorage`). Supabase y las claves de IA son opcionales.

## 🚀 Puesta en marcha

```bash
npm install
npm run dev
```

Abre http://localhost:3000, crea un proyecto y empieza a escribir.

### Activar la IA
Ve a **Ajustes** (⚙) e introduce tu API key de DeepSeek, OpenAI o Gemini. Las claves se guardan **solo en tu dispositivo**.

### Activar GitHub
En **Ajustes**, añade un *Personal Access Token* con permiso `repo`. Luego, dentro de un proyecto, abre el panel de GitHub para vincular un repositorio y hacer pull/push.

## 🔐 Supabase (opcional)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ejecuta `supabase/schema.sql` en el editor SQL (tablas + RLS por usuario).
3. Configura los proveedores OAuth (GitHub/Google/Apple) y el callback `/auth/v1/callback`.
4. Copia `.env.example` a `.env.local` y rellena `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## 📱 Móvil con Capacitor

```bash
CAP_BUILD=1 npm run build   # export estático en /out
npx cap add ios             # o android
npx cap sync
npx cap open ios
```

En producción puedes apuntar el WebView a tu despliegue de Vercel editando `server.url` en `capacitor.config.ts`.

## 🗺️ Estructura

```
src/
  app/                 # App Router (página principal + rutas API)
    api/ai/chat        # proxy unificado a los proveedores de IA
    api/github/*       # repos / pull / push
    auth/callback      # intercambio OAuth de Supabase
  components/          # Editor, FileTree, AgentPanel, GraphView, modales
  lib/
    ai/                # modelos + precios + presets
    supabase/          # clientes browser/server
    store.tsx          # estado local-first (localStorage)
    markdown.ts        # wikilinks, relaciones del grafo, conteo
    manuscript.ts      # exportar manuscrito
    templates.ts       # estructura inicial del proyecto
supabase/schema.sql    # esquema Postgres + RLS
capacitor.config.ts
```

## 🧭 Estado

Implementa la especificación completa: auth con Supabase, proyectos, CRUD de Markdown, sincronización con GitHub **y** Google Drive, agente de IA multi‑proveedor con cálculo de coste, grafo de notas, diffs antes de aplicar, persistencia en la nube y exportación a `.md` / `.docx` / `.epub`.

Notas:
- Las **claves de IA** y los **tokens** de GitHub/Drive se guardan solo en el dispositivo. El token de Google Drive (OAuth) caduca en ~1h; refréscalo desde el OAuth Playground o iniciando sesión con Google.
- La sincronización con Supabase es bidireccional y best‑effort (single‑user); para edición concurrente entre dispositivos conviene añadir resolución de conflictos más fina.
