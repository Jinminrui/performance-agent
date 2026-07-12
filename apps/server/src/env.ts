import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

export function loadEnvFiles(paths = defaultEnvFiles()) {
  for (const path of paths) {
    if (existsSync(path)) {
      process.loadEnvFile(path);
    }
  }
}

function defaultEnvFiles() {
  const serverSrcDir = dirname(fileURLToPath(import.meta.url));
  const repoRoot = resolve(serverSrcDir, "../../..");
  const serverRoot = resolve(serverSrcDir, "..");

  return [
    resolve(repoRoot, ".env"),
    resolve(repoRoot, ".env.local"),
    resolve(serverRoot, ".env"),
    resolve(serverRoot, ".env.local")
  ];
}
