import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadEnvFiles } from "./env";

const originalEnv = { ...process.env };
const tempDirs: string[] = [];

afterEach(() => {
  process.env = { ...originalEnv };
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("loadEnvFiles", () => {
  it("从 env 文件读取 LLM 配置字段", () => {
    const dir = mkdtempSync(join(tmpdir(), "performance-agent-env-"));
    tempDirs.push(dir);
    const envPath = join(dir, ".env");
    writeFileSync(
      envPath,
      [
        "LLM_BASE_URL=https://api.llm.example/v1",
        "LLM_API_KEY=test-key",
        "LLM_MODEL=mimo-v2.5-pro"
      ].join("\n")
    );

    loadEnvFiles([envPath]);

    expect(process.env.LLM_BASE_URL).toBe("https://api.llm.example/v1");
    expect(process.env.LLM_API_KEY).toBe("test-key");
    expect(process.env.LLM_MODEL).toBe("mimo-v2.5-pro");
  });

  it("不覆盖已存在的环境变量", () => {
    const dir = mkdtempSync(join(tmpdir(), "performance-agent-env-"));
    tempDirs.push(dir);
    const envPath = join(dir, ".env");
    writeFileSync(envPath, "LLM_MODEL=file-model");
    process.env.LLM_MODEL = "existing-model";

    loadEnvFiles([envPath]);

    expect(process.env.LLM_MODEL).toBe("existing-model");
  });
});
