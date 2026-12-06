// lib/pin/env-file.ts

/**
 * Persistance best-effort des variables d'environnement du PIN super-admin
 * dans `.env.local` et `.env`.
 */

import { promises as fs } from "node:fs";
import path from "node:path";

const ENV_FILES = [".env.local", ".env"] as const;
const ENV_KEY_REGEX = /^[A-Z][A-Z0-9_]*$/;

function assertValidEnvKey(key: string): void {
  if (!ENV_KEY_REGEX.test(key)) {
    throw new Error(`[ADMIN_PIN_ENV] Clé d'environnement invalide : ${key}`);
  }
}

function assertSafeEnvValue(value: string): void {
  if (/[\r\n"\\]/.test(value)) {
    throw new Error(
      "[ADMIN_PIN_ENV] Valeur interdite : retours à la ligne, guillemets ou antislashs exclus",
    );
  }
}

/**
 * Insère ou remplace exactement `KEY="value"` dans le contenu d'un fichier .env.
 */
function upsertEnvLine(content: string, key: string, value: string): string {
  assertValidEnvKey(key);
  assertSafeEnvValue(value);

  const lineRegex = new RegExp(`^[ \\t]*${key}=[^\\r\\n]*$`, "gm");
  const newLine = `${key}="${value}"`;

  if (lineRegex.test(content)) {
    return content.replace(lineRegex, newLine);
  }

  const trimmed = content.replace(/\r?\n+$/, "");
  const prefix = trimmed.length === 0 ? "" : `${trimmed}\n`;
  return `${prefix}${newLine}\n`;
}

/**
 * Synchronise une variable d'environnement dans `.env.local` et `.env`.
 * Retourne la liste des fichiers effectivement écrits ou déjà à jour.
 */
export async function upsertEnvFiles(
  key: string,
  value: string,
): Promise<string[]> {
  assertValidEnvKey(key);
  assertSafeEnvValue(value);

  const updated: string[] = [];

  for (const fileName of ENV_FILES) {
    const filePath = path.resolve(process.cwd(), fileName);
    try {
      let currentContent = "";
      try {
        currentContent = await fs.readFile(filePath, "utf8");
      } catch (readError) {
        const code = (readError as NodeJS.ErrnoException).code;
        if (code !== "ENOENT") {
          throw readError;
        }
      }

      const nextContent = upsertEnvLine(currentContent, key, value);
      if (nextContent !== currentContent) {
        await fs.writeFile(filePath, nextContent, {
          encoding: "utf8",
          mode: 0o600,
        });
      }
      updated.push(fileName);
    } catch (error) {
      console.error(
        `[ADMIN_PIN_ENV] Impossible de persister ${key} dans ${fileName} :`,
        error,
      );
    }
  }

  return updated;
}
