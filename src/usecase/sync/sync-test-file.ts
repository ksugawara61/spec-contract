/**
 * Keeps a plain vitest test file in step with the specs: parses the test
 * file, when there is one, and returns its new content.
 */
import type { DeclaredSpec } from "../../domain/source/types.ts";
import {
  newTestFileOf,
  type SyncResult,
  syncedTestFileOf,
} from "../../domain/sync/sync-content.ts";
import type { SyncStyle } from "../../domain/sync/types.ts";
import { readTestSource } from "../../infra/source/test-source.ts";

/** The test file's content after the sync, or undefined when nothing changes */
export const syncTestFile = (
  specs: DeclaredSpec[],
  current: { fileName: string; source: string } | undefined,
  style: SyncStyle = { locale: "en" },
): SyncResult =>
  current === undefined
    ? newTestFileOf(specs, style)
    : syncedTestFileOf(
        specs,
        {
          source: current.source,
          testSource: readTestSource(current.fileName, current.source),
        },
        style,
      );
