/**
 * The file system, as the use cases need it.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

export const fileExists = (file: string): boolean => existsSync(file);

export const readText = (file: string): string => readFileSync(file, "utf8");

/** Writes the file, creating its directory when needed */
export const writeText = (file: string, content: string): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

/** Every file named `fileName` under `rootDir`, at any depth */
export const listFilesNamed = (rootDir: string, fileName: string): string[] => {
  if (!existsSync(rootDir)) return [];
  const entries = readdirSync(rootDir, { recursive: true }) as string[];
  return entries
    .filter((entry) => basename(entry) === fileName)
    .map((entry) => join(rootDir, entry));
};
