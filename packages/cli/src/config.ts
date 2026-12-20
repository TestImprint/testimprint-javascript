import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync, renameSync, rmSync, existsSync } from "node:fs";

const CONFIG_DIR = join(homedir(), ".testimprint");
const CONFIG_PATH = join(CONFIG_DIR, "config.json");

export type CliConfig = {
  apiUrl: string;
  apiKey?: string;
};

const DEFAULT_API_URL = "http://localhost:3001";

export function readConfig(): CliConfig {
  if (!existsSync(CONFIG_PATH)) {
    return { apiUrl: DEFAULT_API_URL };
  }
  try {
    const raw = readFileSync(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<CliConfig>;
    return {
      apiUrl: parsed.apiUrl ?? DEFAULT_API_URL,
      apiKey: parsed.apiKey,
    };
  } catch {
    return { apiUrl: DEFAULT_API_URL };
  }
}

export function writeConfig(config: CliConfig): void {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const tmp = join(CONFIG_DIR, randomUUID() + ".tmp");
  try {
    writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600, flag: "wx" });
    renameSync(tmp, CONFIG_PATH);
  } finally {
    rmSync(tmp, { force: true });
  }
}

/**
 * Merge stored config with environment overrides. CLI flags should be applied
 * by the command itself before passing to {@link createApiClient}.
 */
export function resolveConfig(overrides?: Partial<CliConfig>): CliConfig {
  const file = readConfig();
  const apiUrl = overrides?.apiUrl || process.env.TESTIMPRINT_API_URL || file.apiUrl;
  // Never forward the saved login to another origin selected by a CI flag.
  const saved = apiUrl.replace(/\/+$/, "") === file.apiUrl.replace(/\/+$/, "") ? file.apiKey : undefined;
  return { apiUrl, apiKey: overrides?.apiKey || process.env.TESTIMPRINT_API_KEY || saved };
}

export function configPath(): string {
  return CONFIG_PATH;
}
