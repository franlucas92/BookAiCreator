import type { FileType } from "@/lib/types";

export interface TemplateFile {
  path: string;
  type: FileType;
  title: string;
  content: string;
}

// Estructura de carpetas de la spec (sección 3.2) usada al crear un proyecto.
export const PROJECT_TEMPLATE: TemplateFile[] = [
  {
    path: "biblia/world-overview.md",
    type: "bible",
    title: "Visión del mundo",
    content: `---
genre: fantasía
theme: redención
tone: épico
point_of_view: tercera persona limitada
---

# Visión del mundo

Describe aquí las reglas generales del mundo, su geografía y su historia.

Enlaza otras notas con [[magic-system]] y [[factions]].
`,
  },
  {
    path: "biblia/magic-system.md",
    type: "bible",
    title: "Sistema de magia",
    content: `# Sistema de magia

- Fuente del poder:
- Coste / límites:
- Quién puede usarlo:
`,
  },
  {
    path: "biblia/factions.md",
    type: "bible",
    title: "Facciones",
    content: `# Facciones

## Clan X

Relación con [[protagonist]] y [[villain]].
`,
  },
  {
    path: "characters/protagonist.md",
    type: "character",
    title: "Protagonista",
    content: `# Protagonista

- Deseo:
- Necesidad:
- Defecto:
- Arco: vive en [[main-city]].
`,
  },
  {
    path: "characters/mentor.md",
    type: "character",
    title: "Mentor",
    content: `# Mentor\n\nGuía de [[protagonist]].\n`,
  },
  {
    path: "characters/villain.md",
    type: "character",
    title: "Villano",
    content: `# Villano\n\nLidera el [[factions|Clan X]].\n`,
  },
  {
    path: "locations/main-city.md",
    type: "location",
    title: "Ciudad principal",
    content: `# Ciudad principal\n\nEscenario central de [[02-first-encounter]].\n`,
  },
  {
    path: "locations/village.md",
    type: "location",
    title: "Aldea",
    content: `# Aldea\n\nOrigen de [[protagonist]].\n`,
  },
  {
    path: "chapters/01-prologue.md",
    type: "chapter",
    title: "01 · Prólogo",
    content: `---
order: 1
---

# Prólogo

Comienza tu historia aquí.
`,
  },
  {
    path: "chapters/02-first-encounter.md",
    type: "chapter",
    title: "02 · Primer encuentro",
    content: `---
order: 2
---

# Primer encuentro

[[protagonist]] llega a [[main-city]].
`,
  },
  {
    path: "chapters/03-conflict.md",
    type: "chapter",
    title: "03 · Conflicto",
    content: `---
order: 3
---

# Conflicto

El choque con el [[factions|Clan X]] se intensifica.
`,
  },
  {
    path: "sources/reference-books.md",
    type: "source",
    title: "Libros de referencia",
    content: `# Libros de referencia\n\n- \n`,
  },
  {
    path: "sources/research-links.md",
    type: "source",
    title: "Enlaces de investigación",
    content: `# Enlaces de investigación\n\n- \n`,
  },
];
