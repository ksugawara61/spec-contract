/**
 * Which spec or scenario files a reporter checks.
 */
import { join } from "node:path";
import type { SpecCoverageMode } from "../../domain/report/types.ts";
import { fileExists, listFilesNamed } from "../../infra/fs/files.ts";

export type CoverageFilesQuery = {
  mode: SpecCoverageMode;
  /** Where to look in `"full"` mode */
  rootDir: string;
  /** The file name of a spec or a scenario, such as `spec.ts` */
  fileName: string;
  /** The directories of the test files that ran */
  executedDirs: Iterable<string>;
};

/**
 * In `"full"` mode, every file under `rootDir`. In `"related"` mode, only
 * the file next to each test that ran: searching recursively would count
 * nested features whose tests did not run as uncovered.
 */
export const coverageFilesOf = ({
  executedDirs,
  fileName,
  mode,
  rootDir,
}: CoverageFilesQuery): string[] =>
  mode === "full"
    ? listFilesNamed(rootDir, fileName)
    : [...executedDirs]
        .map((dir) => join(dir, fileName))
        .filter((file) => fileExists(file));
