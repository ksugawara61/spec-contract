/**
 * Decides what `spec-contract sync` changes: which cases need a test, which
 * tests need a new title, and which tests no longer have a case.
 */
import type { DeclaredSpec, ManagedTest } from "../source/types.ts";
import { type SyncLocale, testTitleOf } from "./sentence.ts";
import type { SyncPlan } from "./types.ts";

export const planSync = (
  specs: DeclaredSpec[],
  tests: ManagedTest[],
  locale: SyncLocale,
): SyncPlan => {
  const declared = specs.flatMap(({ cases }) => cases);
  const declaredById = new Map(declared.map((item) => [item.specId, item]));
  const testedIds = new Set(tests.map(({ specId }) => specId));
  return {
    added: declared.filter(({ specId }) => !testedIds.has(specId)),
    removed: tests.filter(({ specId }) => !declaredById.has(specId)),
    renamed: tests.flatMap((test) => {
      const item = declaredById.get(test.specId);
      return item === undefined ||
        testTitleOf(item.specCase, locale) === test.title
        ? []
        : [{ declared: item, test }];
    }),
  };
};

/** One line per change, as `spec-contract sync` prints them */
export const planLinesOf = (plan: SyncPlan): string[] => [
  ...plan.added.map(({ specId }) => `  + ${specId}`),
  ...plan.renamed.map(({ test }) => `  ~ ${test.specId} (renamed)`),
  ...plan.removed.map(({ specId }) => `  - ${specId}`),
];
