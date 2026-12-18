/**
 * `spec-contract sync`: keeps a plain vitest test file in step with a spec
 * file. Every declared case gets one `it` whose options carry the case's spec
 * id in `meta`, and whose body starts as `// Given …` comments for a person or
 * a coding agent to fill in.
 *
 * - A case without a test gets a skeleton.
 * - A test whose title no longer matches its case is renamed. A body that
 *   still holds only comments gets the new comments too.
 * - A test whose spec id is no longer declared is removed.
 *
 * With `--check` nothing is written, and any of these exits with 1.
 */
import { basename, dirname, join } from "node:path";
import { planLinesOf } from "../../domain/sync/plan.ts";
import { fileExists, readText, writeText } from "../../infra/fs/files.ts";
import { readDeclaredSpecs } from "../../infra/source/spec-source.ts";
import { parseSyncArgs, SYNC_USAGE, type SyncOptions } from "./args.ts";
import { syncTestFile } from "./sync-test-file.ts";

export type SyncOutput = {
  log: (line: string) => void;
  error: (line: string) => void;
};

const testFileOf = (specFile: string, testFileName: string | undefined) => {
  const dir = dirname(specFile);
  if (testFileName !== undefined) return join(dir, testFileName);
  const tsx = join(dir, "test.tsx");
  return fileExists(tsx) ? tsx : join(dir, "test.ts");
};

/** Syncs the test file of one spec file, and returns whether it was out of step */
const syncSpecFile = (
  specFile: string,
  options: SyncOptions,
  output: SyncOutput,
): boolean => {
  const testFile = testFileOf(specFile, options.testFileName);
  const specs = readDeclaredSpecs(basename(specFile), readText(specFile));
  const current = fileExists(testFile)
    ? { fileName: basename(testFile), source: readText(testFile) }
    : undefined;
  const { content, plan } = syncTestFile(specs, current, {
    describe: options.describe,
    locale: options.locale,
  });
  if (content === undefined) {
    output.log(`${testFile}: in step`);
    return false;
  }
  output.log(`${testFile}:${current === undefined ? " (new file)" : ""}`);
  for (const line of planLinesOf(plan)) output.log(line);
  if (!options.check) writeText(testFile, content);
  return true;
};

/** Syncs every spec file and returns the exit code */
const syncSpecFiles = (options: SyncOptions, output: SyncOutput): number => {
  const outOfStep: boolean[] = [];
  for (const specFile of options.specFiles) {
    try {
      outOfStep.push(syncSpecFile(specFile, options, output));
    } catch (error) {
      output.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }
  if (options.check && outOfStep.includes(true)) {
    output.error("\nRun `spec-contract sync` to bring the test files in step.");
    return 1;
  }
  return 0;
};

/** Runs `spec-contract sync` and returns the exit code */
export const runSync = (args: string[], output: SyncOutput): number => {
  if (args.includes("--help") || args.includes("-h")) {
    output.log(SYNC_USAGE);
    return 0;
  }
  const options = parseSyncArgs(args);
  if (typeof options === "string") {
    output.error(`spec-contract sync: ${options}\n\n${SYNC_USAGE}`);
    return 1;
  }
  return syncSpecFiles(options, output);
};
