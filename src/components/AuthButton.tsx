"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { IconGithub, IconLogout } from "./icons";

export default function AuthButton() {
  const { enabled, loading, user, signIn, signOut } = useAuth();
  const { cloudSyncing } = useStore();
  const [open, setOpen] = useState(false);

  if (!enabled) {
    return (
      <span
        title="Configura NEXT_PUBLIC_SUPABASE_URL y ANON_KEY para activar la nube"
        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)]"
      >
        Modo local
      </span>
    );
  }

  if (loading) {
    return <span className="text-xs text-[var(--muted)]">…</span>;
  }

  if (user) {
    const name =
      (user.user_metadata?.name as string) ||
      (user.user_metadata?.user_name as string) ||
      user.email ||
      "Cuenta";
    const avatar = user.user_metadata?.avatar_url as string | undefined;
    return (
      <div className="flex items-center gap-2">
        {cloudSyncing && (
          <span className="text-[11px] text-[var(--accent-2)]">sincronizando…</span>
        )}
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-7 w-7 rounded-full" />
        ) : null}
        <span className="max-w-[120px] truncate text-sm">{name}</span>
        <button
          onClick={() => signOut()}
          title="Cerrar sesión"
          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
        >
          <IconLogout size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
      >
        Iniciar sesión
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-[var(--border)] bg-[var(--panel)] p-1 shadow-xl">
          <button
            onClick={() => signIn("github")}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-[var(--panel-2)]"
          >
            <IconGithub size={16} /> Continuar con GitHub
          </button>
          <button
            onClick={() => signIn("google")}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-[var(--panel-2)]"
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white text-[10px] font-bold text-black">
              G
            </span>
            Continuar con Google
          </button>
        </div>
      )}
    </div>
  );
}
