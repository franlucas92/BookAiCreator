import type { AIProvider } from "@/lib/types";

// Precios en USD por 1.000.000 de tokens (input / output).
// Valores de referencia según la especificación (junio 2026). Editables.
export interface ModelDef {
  id: string;
  label: string;
  provider: AIProvider;
  inputPricePerM: number;
  outputPricePerM: number;
}

export const MODELS: ModelDef[] = [
  // DeepSeek
  {
    id: "deepseek-chat",
    label: "DeepSeek Chat (rápido y barato)",
    provider: "deepseek",
    inputPricePerM: 0.27,
    outputPricePerM: 1.1,
  },
  {
    id: "deepseek-reasoner",
    label: "DeepSeek Reasoner (planificación)",
    provider: "deepseek",
    inputPricePerM: 0.55,
    outputPricePerM: 2.19,
  },
  // OpenAI
  {
    id: "gpt-4.1-mini",
    label: "GPT-4.1 mini (equilibrio coste/calidad)",
    provider: "openai",
    inputPricePerM: 0.4,
    outputPricePerM: 1.6,
  },
  {
    id: "gpt-4.1-nano",
    label: "GPT-4.1 nano (ultra económico)",
    provider: "openai",
    inputPricePerM: 0.1,
    outputPricePerM: 0.4,
  },
  // Google Gemini
  {
    id: "gemini-flash-lite-latest",
    label: "Gemini Flash Lite (auxiliar barato)",
    provider: "google",
    inputPricePerM: 0.075,
    outputPricePerM: 0.3,
  },
  {
    id: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    provider: "google",
    inputPricePerM: 0.3,
    outputPricePerM: 2.5,
  },
];

export function getModel(id: string): ModelDef | undefined {
  return MODELS.find((m) => m.id === id);
}

export function modelsByProvider(provider: AIProvider): ModelDef[] {
  return MODELS.filter((m) => m.provider === provider);
}

export function computeCost(
  model: ModelDef,
  promptTokens: number,
  completionTokens: number,
) {
  const inputCost = (promptTokens / 1_000_000) * model.inputPricePerM;
  const outputCost = (completionTokens / 1_000_000) * model.outputPricePerM;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  deepseek: "DeepSeek",
  openai: "OpenAI",
  google: "Google (Gemini)",
};

export const PROVIDER_DOCS: Record<AIProvider, string> = {
  deepseek: "https://platform.deepseek.com/api_keys",
  openai: "https://platform.openai.com/api-keys",
  google: "https://aistudio.google.com/app/apikey",
};
