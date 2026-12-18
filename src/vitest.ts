/**
 * `spec-contract/vitest`: registers the cases of a spec as vitest tests.
 * It depends on vitest, so it is a subpath and never part of the main entry.
 */
import {
  specIt as specItOf,
  specItEach as specItEachOf,
} from "./runner/vitest/spec-it.ts";

/**
 * Registers a case of a spec as one test, written in the same
 * given / when / yields phases as the spec. `specIt.each` runs it over rows.
 */
export const specIt = specItOf;

/** Runs one case of a spec over several rows of data, one test per row. */
export const specItEach = specItEachOf;

export type {
  SpecItEachPhases,
  SpecItEachRow,
  SpecItPhase,
  SpecItPhases,
} from "./runner/vitest/spec-it.ts";
/** Re-exported so that loading this entry also types `meta.specContractCaseId` */
export type { SpecContractTaskMeta } from "./vitest-meta.ts";
