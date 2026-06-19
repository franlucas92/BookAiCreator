// Presets de agente específicos para escritura de libros (sección 7.3 de la spec).

export interface AgentPreset {
  id: string;
  label: string;
  description: string;
  // Plantilla de instrucción; {context} se sustituye por los archivos adjuntos.
  buildPrompt: (instruction: string) => string;
}

export const SYSTEM_PROMPT = `Eres un asistente experto en escritura creativa de libros y worldbuilding.
Respondes en el idioma del usuario. Mantienes coherencia con la "biblia" del proyecto
(reglas del mundo, tono, punto de vista) y con los personajes. Cuando propongas reescrituras,
devuelves el texto final listo para usar, en Markdown, sin explicaciones innecesarias salvo que se pidan.`;

export const PRESETS: AgentPreset[] = [
  {
    id: "free",
    label: "Instrucción libre",
    description: "Escribe tu propia instrucción para el agente.",
    buildPrompt: (i) => i,
  },
  {
    id: "rewrite-tone",
    label: "Reescribir escena manteniendo tono",
    description: "Reescribe el texto adjunto conservando voz y registro.",
    buildPrompt: (i) =>
      `Reescribe la escena de los archivos adjuntos manteniendo el tono, la voz narrativa y el punto de vista. ${i || ""}\nDevuelve solo la escena reescrita.`,
  },
  {
    id: "consistency",
    label: "Checklist de coherencia de worldbuilding",
    description: "Analiza incoherencias respecto a la biblia.",
    buildPrompt: (i) =>
      `Analiza los archivos adjuntos y genera un checklist de posibles incoherencias de worldbuilding (reglas del mundo, magia, cronología, personajes). ${i || ""}\nDevuelve una lista con casillas Markdown.`,
  },
  {
    id: "dialogue-variants",
    label: "Generar 5 variantes de diálogo",
    description: "Propone 5 versiones de un diálogo clave.",
    buildPrompt: (i) =>
      `A partir del contexto adjunto, genera 5 variantes del diálogo solicitado, numeradas, cada una con un matiz distinto (tensión, humor, frialdad, vulnerabilidad, ambigüedad). ${i || ""}`,
  },
  {
    id: "chapter-outline",
    label: "Proponer esquema de capítulo",
    description: "Crea un esquema de escenas para un capítulo.",
    buildPrompt: (i) =>
      `Propón un esquema de capítulo (escenas, objetivos de cada escena, beats emocionales y ganchos) coherente con el contexto adjunto. ${i || ""}`,
  },
  {
    id: "summarize",
    label: "Resumir capítulo para la biblia",
    description: "Genera un resumen apto para la biblia del proyecto.",
    buildPrompt: (i) =>
      `Resume el capítulo adjunto en un formato apto para la biblia del proyecto: sinopsis breve, personajes implicados, cambios de estado del mundo y revelaciones. ${i || ""}`,
  },
];

export function getPreset(id: string): AgentPreset {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}
