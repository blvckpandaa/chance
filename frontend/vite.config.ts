/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiTarget = process.env.VITE_API_PROXY ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  build: {
    // Production CSP allows self-hosted fonts, including the smaller Uzbek subsets.
    assetsInlineLimit: file => file.endsWith(".woff2") ? false : undefined,
    rollupOptions: { input: ["index.html", "watch.html"] },
  },
  server: {
    port: 5173,
    proxy: { "/api": apiTarget, "/media": apiTarget },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
