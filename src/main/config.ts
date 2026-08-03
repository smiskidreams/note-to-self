import { getConfig, setConfig } from "./db";
import type { AppConfig } from "./types";

export function getAppConfig(): AppConfig {
  return {
    vaultPath: getConfig("vault_path"),
  };
}

export function setVaultPath(path: string): void {
  setConfig("vault_path", path);
}
