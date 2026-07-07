import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { InlineConfig } from "vitest";

type ViteConfigWithTest = Parameters<typeof defineConfig>[0] & {
  test: InlineConfig;
};

const config = {
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "src/test/setup.ts"
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: "src/sidepanel/index.html",
        background: "src/background/index.ts",
        content: "src/content/index.ts"
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name].js",
        assetFileNames: "assets/[name][extname]"
      }
    }
  }
} satisfies ViteConfigWithTest;

export default defineConfig(config);
