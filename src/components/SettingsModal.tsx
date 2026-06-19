"use client";

import { useStore } from "@/lib/store";
import { MODELS, PROVIDER_DOCS, PROVIDER_LABELS } from "@/lib/ai/models";
import type { AIProvider } from "@/lib/types";
import Modal from "./Modal";

const FIELDS: { provider: AIProvider; placeholder: string }[] = [
  { provider: "deepseek", placeholder: "sk-..." },
  { provider: "openai", placeholder: "sk-..." },
  { provider: "google", placeholder: "AIza..." },
];

export default function SettingsModal({ onClose }: { onClose: () => void }) {
  const { apiKeys, setApiKeys } = useStore();

  return (
    <Modal title="Ajustes · Modelos de IA y claves" onClose={onClose}>
      <p className="mb-4 text-sm text-[var(--muted)]">
        Las claves se guardan solo en este dispositivo (localStorage) y se envían
        únicamente al hacer una consulta. Nunca se almacenan en el servidor.
      </p>

      <div className="space-y-4">
        {FIELDS.map(({ provider, placeholder }) => (
          <div key={provider}>
            <label className="mb-1 flex items-center justify-between text-sm font-medium">
              {PROVIDER_LABELS[provider]}
              <a
                href={PROVIDER_DOCS[provider]}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[var(--accent-2)] hover:underline"
              >
                Obtener clave ↗
              </a>
            </label>
            <input
              type="password"
              value={apiKeys[provider] ?? ""}
              onChange={(e) => setApiKeys({ [provider]: e.target.value })}
              placeholder={placeholder}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>
        ))}

        <div>
          <label className="mb-1 block text-sm font-medium">
            GitHub Personal Access Token
          </label>
          <input
            type="password"
            value={apiKeys.githubToken ?? ""}
            onChange={(e) => setApiKeys({ githubToken: e.target.value })}
            placeholder="github_pat_... (scope: repo)"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <p className="mt-1 text-xs text-[var(--muted)]">
            Crea un token en GitHub → Settings → Developer settings → Tokens con
            permiso <code>repo</code>.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Google Drive · Access Token (OAuth)
          </label>
          <input
            type="password"
            value={apiKeys.googleAccessToken ?? ""}
            onChange={(e) => setApiKeys({ googleAccessToken: e.target.value })}
            placeholder="ya29.a0..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <p className="mt-1 text-xs text-[var(--muted)]">
            Token OAuth con scope <code>drive.file</code>. Obtenlo desde el OAuth
            Playground de Google o vía Supabase con el provider de Google. Caduca
            en ~1h.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 text-sm font-semibold">Precios por 1M tokens (USD)</div>
        <div className="overflow-hidden rounded-lg border border-[var(--border)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--panel-2)] text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2">Modelo</th>
                <th className="px-3 py-2">Input</th>
                <th className="px-3 py-2">Output</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((m) => (
                <tr key={m.id} className="border-t border-[var(--border)]">
                  <td className="px-3 py-1.5">{m.label}</td>
                  <td className="px-3 py-1.5">${m.inputPricePerM}</td>
                  <td className="px-3 py-1.5">${m.outputPricePerM}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
