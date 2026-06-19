import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Proxy unificado para los proveedores de IA. La API key se recibe por petición
// (puede guardarse solo en el cliente, máxima privacidad) y nunca se persiste aquí.

interface ChatBody {
  provider: "deepseek" | "openai" | "google";
  model: string;
  apiKey: string;
  system?: string;
  messages: { role: "user" | "assistant" | "system"; content: string }[];
}

const ENDPOINTS = {
  deepseek: "https://api.deepseek.com/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
};

export async function POST(req: NextRequest) {
  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { provider, model, apiKey, system, messages } = body;
  if (!apiKey) {
    return NextResponse.json(
      { error: `Falta la API key de ${provider}. Configúrala en Ajustes.` },
      { status: 400 },
    );
  }

  try {
    if (provider === "google") {
      return await callGemini({ model, apiKey, system, messages });
    }
    return await callOpenAICompatible({
      url: ENDPOINTS[provider],
      model,
      apiKey,
      system,
      messages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

async function callOpenAICompatible(args: {
  url: string;
  model: string;
  apiKey: string;
  system?: string;
  messages: ChatBody["messages"];
}) {
  const { url, model, apiKey, system, messages } = args;
  const finalMessages = system
    ? [{ role: "system", content: system }, ...messages]
    : messages;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages: finalMessages, temperature: 0.8 }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Error del proveedor (${res.status})`,
    );
  }

  const content = data?.choices?.[0]?.message?.content ?? "";
  const usage = data?.usage ?? {};
  return NextResponse.json({
    content,
    promptTokens: usage.prompt_tokens ?? 0,
    completionTokens: usage.completion_tokens ?? 0,
  });
}

async function callGemini(args: {
  model: string;
  apiKey: string;
  system?: string;
  messages: ChatBody["messages"];
}) {
  const { model, apiKey, system, messages } = args;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const payload: Record<string, unknown> = { contents };
  if (system) {
    payload.systemInstruction = { parts: [{ text: system }] };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Error de Gemini (${res.status})`);
  }

  const content =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("") ?? "";
  const usage = data?.usageMetadata ?? {};
  return NextResponse.json({
    content,
    promptTokens: usage.promptTokenCount ?? 0,
    completionTokens: usage.candidatesTokenCount ?? 0,
  });
}
