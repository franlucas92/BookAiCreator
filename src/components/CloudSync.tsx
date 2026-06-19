"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { loadAll, reconcile } from "@/lib/supabase/repo";

// Sincroniza el store local con Supabase cuando hay sesión: hace un pull inicial
// y luego reconcilia (upsert + borrado) con debounce ante cambios locales.
export default function CloudSync() {
  const { client, user } = useAuth();
  const {
    hydrated,
    projects,
    files,
    usageLogs,
    mergeCloud,
    setCloudSyncing,
  } = useStore();
  const pulledFor = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pull inicial al iniciar sesión.
  useEffect(() => {
    if (!client || !user || !hydrated) {
      if (!user) pulledFor.current = null;
      return;
    }
    if (pulledFor.current === user.id) return;
    pulledFor.current = user.id;
    setCloudSyncing(true);
    loadAll(client, user.id)
      .then((data) => mergeCloud(data))
      .catch((e) => console.error("Cloud pull error", e))
      .finally(() => setCloudSyncing(false));
  }, [client, user, hydrated, mergeCloud, setCloudSyncing]);

  // Push reconciliado con debounce ante cambios.
  useEffect(() => {
    if (!client || !user || !hydrated) return;
    if (pulledFor.current !== user.id) return; // espera al pull inicial
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCloudSyncing(true);
      reconcile(client, user.id, { projects, files, usageLogs })
        .catch((e) => console.error("Cloud push error", e))
        .finally(() => setCloudSyncing(false));
    }, 1500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [client, user, hydrated, projects, files, usageLogs, setCloudSyncing]);

  return null;
}
