"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase/client";

interface AuthValue {
  enabled: boolean;
  loading: boolean;
  user: User | null;
  client: SupabaseClient | null;
  signIn: (provider: "github" | "google") => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState<SupabaseClient | null>(() => getSupabaseBrowser());
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }
    client.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = client.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [client]);

  const value = useMemo<AuthValue>(
    () => ({
      enabled: !!client,
      loading,
      user,
      client,
      async signIn(provider) {
        if (!client) return;
        const scopes =
          provider === "github"
            ? "repo read:user"
            : "https://www.googleapis.com/auth/drive.file";
        await client.auth.signInWithOAuth({
          provider,
          options: {
            scopes,
            redirectTo:
              typeof window !== "undefined"
                ? `${window.location.origin}/auth/callback`
                : undefined,
          },
        });
      },
      async signOut() {
        await client?.auth.signOut();
      },
    }),
    [client, user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
