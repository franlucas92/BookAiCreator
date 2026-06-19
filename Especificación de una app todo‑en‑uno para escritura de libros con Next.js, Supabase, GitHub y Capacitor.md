# Especificación de una app todo‑en‑uno para escritura de libros

## 1. Objetivo y visión

La aplicación será un entorno todo‑en‑uno para escritura de libros (novelas y otros formatos largos) que reemplace el uso combinado de Cursor (como IDE con agente) y Obsidian (como gestor de notas y mapas de conocimiento), añadiendo además sincronización con GitHub y almacenamiento en la nube (GitHub y Google Drive) desde web y móvil (via Capacitor).

El usuario podrá:
- Crear proyectos de libro en local o conectados a cuentas de terceros (GitHub, Google, Apple).
- Gestionar carpetas y archivos Markdown con estructura de "biblia" (worldbuilding), capítulos, fuentes, etc.
- Invocar un agente tipo "Cursor" para generar, reescribir y organizar texto, referenciando archivos del proyecto.
- Visualizar mapas de relaciones estilo Obsidian (grafo de notas) entre archivos, personajes, lugares y conceptos.
- Sincronizar cambios con repositorios GitHub (commits automáticos) y opcionalmente con Google Drive.
- Configurar claves de API para modelos de IA económicos (DeepSeek‑Chat, GPT‑4.1‑mini, Gemini Flash, etc.) y ver el coste por consulta y acumulado.

La app se construirá con **Next.js 16.2.x (App Router)**, **Supabase (supabase-js v2.x)**, y se empaquetará para móvil con **Capacitor 8.x**.[^1][^2][^3][^4][^5][^6][^7][^8][^9]

## 2. Stack técnico principal

### 2.1 Frontend Web

- **Framework**: Next.js 16.2.x con App Router y React 19.[^10][^8][^1]
- **Renderizado**: combinación de Server Components y Client Components donde sea necesario (editor de texto, grafo, etc.).
- **Bundler**: Turbopack (por defecto en Next 16) para mejor rendimiento en desarrollo y build.[^1][^10]
- **UI**: React + tu sistema de diseño propio (Tailwind CSS opcional) para aprovechar tu experiencia de UI/UX.

### 2.2 Backend (API y lógica de negocio)

- **Route Handlers** en `/app/api/*` de Next.js para implementar:
  - Integración con GitHub REST API (listar repos, leer/escribir archivos, commits).
  - Integración con Google Drive API (subida/descarga de archivos opcional).
  - Llamadas a APIs de modelos de IA (DeepSeek, OpenAI, Google AI).
  - Endpoints internos para cálculo de coste acumulado de tokens.
- **Supabase Edge Functions** opcionales para tareas intensivas o colas (por ejemplo, generación de libro completo, jobs de reindexación del grafo).

### 2.3 Autenticación y base de datos

- **Supabase Auth** con proveedores OAuth:
  - GitHub, Google, Apple como social providers.
  - Email/password opcional.[^11][^12]
- **Supabase Postgres** como base de datos principal para:
  - Usuarios, proyectos y configuración.
  - Índices de archivos (metadatos), relaciones y grafos.
  - Logs de uso de IA y coste por token.

- Cliente: `@supabase/supabase-js@2.x` inicializado en cliente y servidor de Next según las guías oficiales.[^3][^6][^7]

### 2.4 App móvil

- **Capacitor 8.4.x** (última versión estable) para envolver la app web y exponer APIs nativas.[^2][^5][^9]
- Uso de **WebView** principal apuntando a la URL de Vercel (p.ej. `https://app.tulibro.com`).
- Plugins nativos (Capacitor core o de terceros) para:
  - Notificaciones push.
  - Acceso a sistema de archivos (descarga de zips, exportar libro completo como `.md` o `.epub`).
  - In-App Browser para OAuth si se requiere fuera del WebView.[^13][^14][^15][^16]

## 3. Modelo de datos y estructura de proyectos

### 3.1 Entidades principales en Postgres (Supabase)

Tablas sugeridas:

- `users`
  - `id` (uuid)
  - `auth_provider` (github/google/apple/email)
  - `display_name`
  - `avatar_url`

- `projects`
  - `id` (uuid)
  - `user_id` (fk a users)
  - `title`
  - `slug`
  - `storage_mode` ("local", "github", "drive")
  - `github_repo_full_name` (nullable)
  - `drive_folder_id` (nullable)
  - `created_at`, `updated_at`

- `files`
  - `id` (uuid)
  - `project_id` (fk)
  - `path` (p.ej. `chapters/01-intro.md`)
  - `type` ("chapter", "character", "location", "note", "source", etc.)
  - `title`
  - `last_commit_sha` (si se sincroniza con git)
  - `word_count` (cacheado)
  - `updated_at`

- `relations`
  - `id`
  - `project_id`
  - `from_file_id`
  - `to_file_id`
  - `relation_type` ("mentions", "is_part_of", "in_same_arc", etc.)

- `ai_providers`
  - `id`
  - `user_id`
  - `provider` ("openai", "deepseek", "google")
  - `api_key` (encriptado o guardado solo en cliente si se quiere máxima privacidad)

- `ai_usage_logs`
  - `id`
  - `user_id`
  - `project_id`
  - `provider`
  - `model`
  - `prompt_tokens`
  - `completion_tokens`
  - `input_cost`
  - `output_cost`
  - `total_cost`
  - `created_at`

Este esquema permite:
- Saber qué proyectos tiene cada usuario y cómo se almacenan.
- Mapear los archivos internos (aunque la fuente de verdad de contenido siga siendo GitHub/Drive/local).
- Mantener un grafo de relaciones explícitas entre archivos.
- Auditar el coste de IA por usuario y proyecto.

### 3.2 Estructura de carpetas del proyecto de libro

En el repo (GitHub/local) cada proyecto seguirá una convención en Markdown, por ejemplo:

- `/biblia/`
  - `world-overview.md`
  - `magic-system.md`
  - `factions.md`
- `/characters/`
  - `protagonist.md`
  - `mentor.md`
  - `villain.md`
- `/locations/`
  - `main-city.md`
  - `village.md`
- `/chapters/`
  - `01-prologue.md`
  - `02-first-encounter.md`
  - `03-conflict.md`
- `/sources/`
  - `reference-books.md`
  - `research-links.md`

La app deberá:
- Permitir crear estas carpetas y archivos a mano.
- Sincronizarlos con GitHub/Drive (lectura/escritura).
- Usarlos como contexto para el agente de IA (adjuntando uno o varios archivos al prompt).

### 3.3 Generación de archivo único del libro

La app incluirá una acción "Generar manuscrito" que:
- Ordena los archivos de `/chapters/` según un campo numérico o metadata en frontmatter.
- Los concatena en un único `.md` o `.docx` o `.epub` (esta última parte se puede delegar a una librería en Edge Function o a un servicio externo).
- Opcionalmente hace commit automático de ese archivo en GitHub (`/exports/book-full.md`).[^17]

## 4. Integración con GitHub

### 4.1 Autenticación con GitHub (Supabase OAuth)

Se usará Supabase Auth con el provider GitHub:
- Configurar GitHub OAuth App en la consola de GitHub con callback a Supabase (`/auth/v1/callback`).[^12]
- En el frontend, llamar a `supabase.auth.signInWithOAuth({ provider: 'github', options: { scopes: 'repo read:user' } })` para obtener acceso a repos públicos y privados.[^18][^19]
- Supabase devolverá una sesión con `provider_token` (access token de GitHub) que se usará desde el backend de Next para consumir la REST API de GitHub.[^19][^3]

### 4.2 Listado e importación de repositorios

Endpoints de GitHub relevantes:
- `GET /user/repos` para listar repos donde el usuario tiene permisos.[^20][^17]
- Otras variantes (`/users/{username}/repos`) para visibilidad pública.[^21][^22]

Flujo de importación de proyecto:
1. Usuario inicia sesión con GitHub.
2. La app lista repositorios disponibles usando el token.
3. Usuario escoge un repo o crea uno nuevo (llamada a `POST /user/repos`).[^17]
4. La app lo registra en `projects.github_repo_full_name`.

### 4.3 Lectura y escritura de archivos Markdown

Uso de la API de contenidos de GitHub:
- Lectura de archivo: `GET /repos/{owner}/{repo}/contents/{path}` devuelve contenido base64.[^17]
- Escritura/actualización: `PUT /repos/{owner}/{repo}/contents/{path}` con cuerpo:
  - `message` (mensaje de commit).
  - `content` (base64 del archivo).
  - `sha` (hash del último commit del archivo si se actualiza).[^17]

La app deberá:
- Mantener en `files.last_commit_sha` el SHA actual para evitar conflictos.
- Gestionar un simple flujo de "pull/merge" en caso de cambios concurrentes.

### 4.4 Descarga completa de repositorio

Para copias locales o exportaciones:
- Endpoint: `GET /repos/{owner}/{repo}/zipball/{ref}` para descargar un zip de todo el repo.[^17]
- El backend Next lo proxifica al cliente (web o app móvil) y Capacitor puede guardar ese zip en el sistema de archivos del dispositivo.[^16][^13]

## 5. Integración con Google Drive (opcional)

Para usuarios que prefieran Drive sobre GitHub:
- Autenticación: OAuth2 de Google con scopes `drive.file` para acceso a archivos creados por la app, o `drive` si se necesita más control.[^17]
- Almacenar `drive_folder_id` en la tabla `projects`.
- Usar la Google Drive API para:
  - Crear carpetas y archivos Markdown.
  - Actualizar contenido.
  - Sincronizar la estructura de carpetas con la de la app.

Este canal será alternativo a GitHub: cada proyecto tendrá `storage_mode` = `github` o `drive` o `local`.

## 6. Motor de IA y modelos soportados

### 6.1 Proveedores de IA

La app soportará al menos:
- **DeepSeek**: modelos como `deepseek-v4-flash` (rápido y barato) y variantes de razonamiento (`deepseek-v4` o equivalentes) para tareas de planificación y coherencia narrativa.[^23][^24]
- **OpenAI**: modelos ligeros como `gpt-4.1-nano` y `gpt-5.4-nano`, pensados para ser económicos pero suficientemente potentes para reescritura, brainstorming y análisis de capítulos.[^25][^26][^27]
- **Gemini**: `gemini-flash-lite-latest` como modelo ultra económico y actual para resúmenes, organización de notas y tareas auxiliares.[^28][^29]
- **Opcional (avanzado)**: integración futura con un wrapper externo que exponga `composer-2.5-thinking` vía API (por ejemplo, servicios tipo OpenPaths que ya exponen Composer 2.5 estándar), asumiendo que exista oferta comercial y que el uso se facture aparte de la suscripción de Cursor.[^30][^31][^32]

La app tendrá una sección de "Modelos de IA" donde el usuario pueda:
- Seleccionar qué proveedor y modelo usar por defecto para su proyecto (p.ej. `deepseek-v4-flash` para iteraciones rápidas y `gpt-4.1-nano` para revisiones finas).
- Introducir sus API keys para cada proveedor.
- Ver una pequeña guía con enlaces a documentación oficial para obtener las claves.[^29][^25][^23]

### 6.2 Configuración de API Keys

En la UI de configuración del usuario:
- Campos:
  - `OpenAI API key`
  - `DeepSeek API key`
  - `Google AI (Gemini) API key`
- Las claves se podrán guardar:
  - En Supabase (encriptadas) si se acepta almacenarlas en servidor.
  - O solo en local (localStorage/IndexedDB) si se quiere máxima privacidad; en este caso las llamadas a las APIs se harían desde el cliente con CORS y proxies controlados.

### 6.3 Cálculo de coste por consulta

Para cada proveedor, se almacenarán en configuración global los precios por millón de tokens, por ejemplo:
- DeepSeek‑Chat: valores según su tabla (input/output) de su documentación en 2026.[^24][^23]
- GPT‑4.1‑mini: 0.40 / 1.60 por 1M tokens según precios públicos.[^26][^27][^25]
- Gemini Flash Lite: 0.075 / 0.30 por 1M tokens según rankings de coste.[^29]

En cada llamada a IA, se registrará en `ai_usage_logs`:
- `prompt_tokens` y `completion_tokens` (devueltos por la API cuando esté disponible).
- Se calculará `input_cost = (prompt_tokens / 1_000_000) * input_price`.
- `output_cost = (completion_tokens / 1_000_000) * output_price`.
- `total_cost = input_cost + output_cost`.

La UI mostrará:
- Coste por turno (en el panel de chat/agente).
- Coste total acumulado por proyecto y por proveedor.

## 7. Agente tipo Cursor para texto

### 7.1 Concepto

El "agente estilo Cursor" será una interfaz de chat integrada en la app que:
- Permite escribir instrucciones (prompts) para que el modelo de IA mejore textos, proponga ideas, organice estructuras, etc.
- Permite adjuntar uno o varios archivos del proyecto (capítulos, fichas de personajes, biblia) como contexto.
- Puede ejecutar acciones sobre el repo: crear/editar archivos, reorganizar capítulos, etc., según comandos del usuario.

### 7.2 Diseño de la experiencia

Componentes clave:
- Panel lateral o pestaña "Agente".
- Lista de archivos del proyecto con checkboxes para "Adjuntar al contexto".
- Editor de instrucciones con histórico de mensajes.
- Vista previa de cambios propuestos (diff) antes de aplicar sobre archivos reales.

Flujo típico:
1. El usuario selecciona 2‑3 archivos (p.ej. `world-overview.md`, `protagonist.md`, `02-first-encounter.md`).
2. Escribe una instrucción: "Reescribe esta escena haciendo que el conflicto con el clan X sea más claro".
3. El backend:
   - Lee el contenido de los archivos adjuntos (desde GitHub/Drive/local).
   - Construye un prompt estructurado con contexto + instrucciones.
   - Llama al modelo seleccionado (DeepSeek‑Chat, GPT‑4.1‑mini, etc.).
4. La respuesta se muestra en el panel, con opción de:
   - Insertar directamente en el archivo.
   - Crear un nuevo archivo de versión.
   - Guardar como sugerencia.

### 7.3 Tipos de tareas preconfiguradas (presets)

Presets de agente específicos para escritura de libros:
- "Reescribir escena manteniendo tono".
- "Checklist de coherencia de worldbuilding".
- "Generar 5 variantes de diálogo".
- "Proponer esquema de capítulo".
- "Resumir capítulo para la biblia".

Cada preset define cómo se construye el prompt y qué archivos se recomiendan como contexto.

## 8. Visualización tipo mapa de Obsidian

### 8.1 Grafo de notas

La app tendrá una vista de "Mapa" donde se renderice un grafo:
- Nodos = archivos (`files`) o entidades (personajes, lugares, conceptos).
- Aristas = relaciones (`relations`) basadas en:
  - Enlaces explícitos (por ejemplo, sintaxis `[[archivo]]` en Markdown).
  - Relaciones definidas manualmente.
  - Relación "mencionado en" basada en análisis de contenido.

El cálculo de relaciones se hará:
- En el backend al guardar archivos (parseando links Markdown).
- Con procesos periódicos (Edge Functions) para análisis más pesados.

Visualmente se puede usar una librería de grafo para React (p.ej. vis-network, Cytoscape, d3-force) integrada en un Client Component.

### 8.2 Interacciones sobre el mapa

- Zoom y pan sobre el grafo.
- Clic en un nodo para abrir el archivo correspondiente.
- Filtros por tipo (solo personajes, solo capítulos, etc.).
- Modo "highlight" para ver cómo un personaje se relaciona con capítulos y localizaciones.

## 9. Estructuras de biblia y fuentes

### 9.1 Biblia de proyecto

La app ofrecerá plantillas para biblia de proyecto:
- Secciones predefinidas (`world-overview.md`, `magic-system.md`, `timeline.md`, etc.).
- Campos sugeridos en frontmatter (p.ej. `genre`, `theme`, `tone`, `point_of_view`).

La biblia servirá como base para prompts, de modo que el agente siempre pueda leer:
- Idioma y registro deseado.
- Normas del mundo (que no se contradigan en las sugerencias).

### 9.2 Fuentes y documentación

Sección "Fuentes" donde se puedan:
- Guardar referencias (libros, artículos, links).
- Anotar citas o ideas que inspiren la novela.

Estas fuentes se pueden usar como contexto cuando el agente tenga que escribir escenas que respeten un determinado estilo o referencia.

## 10. Sincronización y modos de almacenamiento

### 10.1 Modo local

- Todos los archivos viven en el filesystem del dispositivo/PC.
- La app gestiona los archivos con la API de Node (en desarrollo) y con APIs nativas vía Capacitor en móvil.[^33][^16]
- Opción de exportar/importar proyectos como zip.

### 10.2 Modo GitHub

- Fuente de verdad = repositorio GitHub.
- La app mantiene un índice de archivos en la tabla `files`, pero el contenido siempre se lee/escribe vía GitHub API.
- Commits automáticos con mensajes generados ("Update chapter 02", "Refactor character sheet", etc.).[^17]

### 10.3 Modo Google Drive

- Similar al modo GitHub pero usando Google Drive API como almacenamiento de archivos.
- `drive_folder_id` identifica la carpeta raíz del proyecto en Drive.

## 11. App móvil con Capacitor

### 11.1 WebView principal

- El WebView carga la aplicación Next.js desplegada en Vercel.
- Se configuran rutas deeplink (por ejemplo `mybookapp://project/123`) para abrir proyectos concretos desde notificaciones o enlaces.[^5][^16]

### 11.2 Funciones nativas

Plugins Capacitor recomendados:
- **Filesystem**: para descargar/exportar zips de proyectos o manuscritos.[^34][^16]
- **Push Notifications**: recordatorios de escritura, avisos de coste acumulado de IA, etc.[^16]
- **InAppBrowser / Custom Webview**: para flujos OAuth si se sacan fuera del WebView principal.[^14][^15][^13]

## 12. Tecnologías y versiones recomendadas (Junio 2026)

- **Next.js**: 16.2.x (último stable de la rama 16, soporta React 19, Turbopack y Partial Prerendering).[^8][^10][^1]
- **React**: 19.x (incluido con Next 16).[^10][^1]
- **Capacitor**: 8.4.x (última versión estable, con política de soporte activa).[^9][^2][^5]
- **Supabase JS**: `@supabase/supabase-js@2.x` (último release estable 2.108.x).[^6][^7][^35]
- **Supabase** (backend): proyecto estándar en supabase.com con Postgres y Auth/Social Providers.[^3][^6]
- **GitHub REST API v3** para repos y contenidos.[^36][^20][^17]
- **Google Drive API v3** para almacenamiento opcional.[^17]
- **DeepSeek API** para DeepSeek‑Chat como modelo generalista barato.[^37][^23][^24]
- **OpenAI API** para GPT‑4.1‑mini como modelo creativo de equilibrio coste/calidad.[^27][^25][^26]
- **Google AI Studio / Gemini API** para Gemini Flash como modelo auxiliar de bajo coste.[^28][^29]

## 13. Siguientes pasos

A partir de esta especificación, los siguientes pasos lógicos serían:
- Definir un primer MVP centrado en:
  - Autenticación (Supabase + GitHub).
  - Creación de proyectos con modo GitHub.
  - CRUD de archivos Markdown + sincronización básica con GitHub.
  - Chat de IA simple con un proveedor (DeepSeek‑Chat o GPT‑4.1‑mini).
- Añadir posteriormente:
  - Grafo de notas.
  - Plantillas de biblia y presets de agente.
  - Soporte a Google Drive.
  - Cálculo avanzado de costes y dashboards.

Esta arquitectura permite evolucionar la app hasta cubrir prácticamente todo lo que hoy se hace combinando Cursor + Obsidian + Git, pero con un enfoque específico para escritura de libros y worldbuilding.

---

## References

1. [Next.js 15 vs 14: Every Breaking Change and How to Upgrade](https://www.abhs.in/blog/nextjs-15-vs-nextjs-14-what-changed-should-you-upgrade) - Next.js 15 breaking changes: async APIs, fetch caching defaults, Turbopack stable, React 19. Step-by...

2. [App Development Support Policy](https://capacitorjs.com/docs/main/reference/support-policy) - App Development Support Policy - Capacitor

3. [JavaScript: Initializing | Supabase Docs](https://supabase.com/docs/reference/javascript/initializing) - Supabase API reference for JavaScript: Initializing

4. [Next.js - Wikipedia](https://en.wikipedia.org/wiki/Next.js)

5. [Announcing Capacitor 8 - Ionic Blog](https://ionic.io/blog/announcing-capacitor-8) - Capacitor, our cross-platform native runtime for web apps, continues to grow rapidly in 2025, now ne...

6. [JavaScript: Installing | Supabase Docs](https://supabase.com/docs/reference/javascript/installing) - Supabase API reference for JavaScript: Installing

7. [@supabase/supabase-js - JSR](https://jsr.io/@supabase/supabase-js) - @supabase/supabase-js on JSR: An isomorphic Javascript client for Supabase. Query your Supabase data...

8. [Next.js End of Life (EOL) Dates & Support Status | EOL.Wiki](https://eol.wiki/nextjs/) - Next.js is a React framework by Vercel for building full-stack web applications with server-side ren...

9. [Releases · ionic-team/capacitor](https://github.com/ionic-team/capacitor/releases) - Build cross-platform Native Progressive Web Apps for iOS, Android, and the Web ⚡️ - ionic-team/capac...

10. [Next.js 16.2 Released: What s New for Developers in April 2026 ...](https://wowhow.cloud/blogs/nextjs-16-2-whats-new-april-2026)

11. [Social Authentication - Supabase](https://supabase.com/ui/docs/nextjs/social-auth) - Social authentication block for Next.js

12. [Configure Social Login (OAuth) Providers - Self-Hosting](https://supabase.com/docs/guides/self-hosting/self-hosted-oauth)

13. [Getting Started - Capacitor Plugin Docs & Examples](https://capgo.app/docs/plugins/inappbrowser/getting-started/) - Install @capgo/capacitor-inappbrowser and start using its current Capacitor API. - Manage updates in...

14. [@artn0nymous/capacitor-webview](https://www.npmjs.com/package/@artn0nymous/capacitor-webview) - A custom capacitor webview plugin.. Latest version: 1.0.6, last published: 16 days ago. Start using ...

15. [@capgo/inappbrowser - Capacitor Live Updates Docume…](https://capgo.app/fr/docs/plugins/inappbrowser/) - Capacitor plugin in app browser. - Gérez les mises à jour en temps réel pour votre application capac...

16. [Capacitor: Everything You've Ever Wanted to Know - Ionic Blog](https://ionic.io/blog/capacitor-everything-youve-ever-wanted-to-know) - Ionic Framework runs in the Web View of a Capacitor app and provides a ton of powerful UI components...

17. [Getting started with the REST API - GitHub Docs](https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api) - Learn how to use the GitHub REST API.

18. [Python: Sign in a user through OAuth | Supabase Docs](https://supabase.com/docs/reference/python/auth-signinwithoauth) - Supabase API reference for Python: Sign in a user through OAuth

19. [JavaScript: signInWithOAuth | Supabase Docs](https://supabase.com/docs/reference/javascript/auth-signinwithoauth) - Examples. Sign in using a third-party provider. const { data, error } = await supabase.auth.signInWi...

20. [List repositories for the authenticated user - GitHub v3 REST API](https://share.apidog.com/apidoc/docs-site/347364/api-3489397) - List repositories for the authenticated user - GitHub v3 REST API

21. [How to Use the GitHub API to List Repositories - Stateful](https://stateful.com/blog/github-api-list-repositories) - So, to list all public repos from a user, send a GET request to https://api.github.com/users/<USER-N...

22. [Getting Repositories through GitHub API @ https://jojozhuang.github.io](https://jojozhuang.github.io/tutorial/getting-repositories-through-github-api/) - Get a list of all repositories from GitHub API by parsing JSON with jq.

23. [DeepSeek API 2026: Complete Pricing, Setup & V4/R1 Cost Guide](https://www.nxcode.io/resources/news/deepseek-api-pricing-complete-guide-2026) - Everything about the DeepSeek API in 2026: V4 at $0.27/M (10–30× cheaper than GPT-5.4), R1 + Chat pr...

24. [DeepSeek API Pricing (2025) — Models, Token Costs ...](https://www.deepseek.international/deepseek-api-pricing-2025-the-no-bs-guide-to-real-costs-smart-savings/) - Full DeepSeek API pricing guide for 2025. See per-model rates, real cost examples, discounts, and a ...

25. [OpenAI Pricing](https://platform.openai.com/pricing) - Pricing information for the OpenAI platform.

26. [GPT 4.1 Mini API Pricing 2026 - Costs, Performance & ...](https://pricepertoken.com/pricing-page/model/openai-gpt-4.1-mini) - GPT 4.1 Mini pricing: $0.40/M input, $1.60/M output. See benchmarks, capabilities, and find the chea...

27. [gpt-4.1-mini Pricing 2026 - OpenAI API Costs | Burnwise](https://www.burnwise.io/ai-pricing/model/gpt-4-1-mini) - gpt-4.1-mini costs $0.4/1M input and $1.6/1M output tokens. Cost-effective GPT-4 with extended conte...

28. [Cheapest AI APIs 2026: All 49 Models Ranked by Price](https://aicostcheck.com/blog/cheapest-ai-apis-2026) - We ranked all 49 AI models across 8 providers by cost per million tokens. From $0.05 to $168 per mil...

29. [Cheapest AI API in June 2026: All 42 Models Ranked by Cost](https://www.getapipulse.com/blog-cheapest-ai-api-june-2026.html) - Gemini Flash Lite is the cheapest at $0.075/1M tokens. See all 42 models ranked, with real cost scen...

30. [Cursor API Docs - OpenPaths](https://openpaths.io/cursor/docs) - Cursor Composer 2.5 (standard and fast tiers) via the Cursor Cloud Agents API — agentic coding with ...

31. [Composer 2.5 API, Pricing, Context Window | OpenPaths](https://openpaths.io/models/composer-2.5) - Composer 2.5 from Cursor: Cursor agentic coding model (standard tier). Runs via Cursor Cloud Agents ...

32. [Cursor Composer 2.5: Benchmarks, Pricing & Full Review](https://www.buildfastwithai.com/blogs/cursor-composer-2-5-review-2026) - The fast tier at $3.00/$15.00 matches Claude Opus 4.7's input price and is cheaper on output ($15 vs...

33. [Announcing Capacitor 2.0 - Ionic Blog](https://ionic.io/blog/announcing-capacitor-2-0) - Today I’m thrilled to announce the 2.0 release of Capacitor, Ionic’s native runtime that makes it ea...

34. [Apple Privacy Manifest](https://ionic.io/blog/announcing-capacitor-6-0) - We're excited to announce Capacitor 6, the latest upgrade to our native runtime for web apps. Read o...

35. [Releases · supabase/supabase-js](https://github.com/supabase/supabase-js/releases) - An isomorphic Javascript client for Supabase. Query your Supabase database, subscribe to realtime ev...

36. [Github API - Get private repositories of user](https://stackoverflow.com/questions/68200480/github-api-get-private-repositories-of-user) - I have created a script that automatically backs up my GitHub repositories on a hard drive. I use my...

37. [DeepSeek API 2026 — Pricing, Python & Node.js Examples](https://deepseek.ai/deepseek-api) - OpenAI-compatible AI API from $0.14/1M tokens. Drop-in migration, full code examples and a live pric...

