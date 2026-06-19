import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.tulibro.app",
  appName: "Libro Studio",
  webDir: "out",
  server: {
    // En producción puedes apuntar el WebView a tu despliegue de Vercel:
    // url: "https://app.tulibro.com",
    // cleartext: false,
    androidScheme: "https",
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
