import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { AuthProvider } from "@/lib/auth";
import CloudSync from "@/components/CloudSync";

export const metadata: Metadata = {
  title: "Libro Studio — escritura de libros con IA",
  description:
    "Entorno todo-en-uno para escribir libros: editor Markdown, agente de IA, grafo tipo Obsidian y sincronización con GitHub.",
};

export const viewport: Viewport = {
  themeColor: "#0b0d12",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          <StoreProvider>
            <CloudSync />
            {children}
          </StoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
