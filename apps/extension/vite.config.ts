import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { dirname, resolve } from "node:path";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, rmdirSync } from "node:fs";
import type { InlineConfig } from "vitest";

type ViteConfigWithTest = Parameters<typeof defineConfig>[0] & {
  test: InlineConfig;
};

function moveSidepanelHtml(): Plugin {
  return {
    name: "move-sidepanel-html",
    writeBundle() {
      const from = resolve(process.cwd(), "dist/src/sidepanel/index.html");
      const to = resolve(process.cwd(), "dist/sidepanel.html");
      const sidepanelDir = resolve(process.cwd(), "dist/src/sidepanel");
      const srcDir = resolve(process.cwd(), "dist/src");

      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);

      rmSync(sidepanelDir, {
        recursive: true,
        force: true
      });

      if (existsSync(srcDir) && readdirSync(srcDir).length === 0) {
        rmdirSync(srcDir);
      }
    }
  };
}

const config = {
  plugins: [react(), moveSidepanelHtml()],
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
