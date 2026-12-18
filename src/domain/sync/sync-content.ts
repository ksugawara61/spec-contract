/**
 * The content of a test file after `spec-contract sync`, from the specs and
 * the test file as parsed.
 */
import type { DeclaredSpec, TestSource } from "../source/types.ts";
import { addEdits } from "./add-edits.ts";
import { applyEdits, removeEdit, renameEdits } from "./edits.ts";
import { planSync } from "./plan.ts";
import { describeNameOf, renderDescribe } from "./render.ts";
import type { SyncPlan, SyncStyle } from "./types.ts";

export type SyncResult = {
  plan: SyncPlan;
  /** The new content, or undefined when nothing changes */
  content: string | undefined;
};

/** A new test file with one describe per feature */
export const newTestFileOf = (
  specs: DeclaredSpec[],
  style: SyncStyle,
): SyncResult => {
  const blocks = specs
    .filter(({ cases }) => cases.length > 0)
    .map(({ cases, featureId }) =>
      renderDescribe(describeNameOf(featureId, style), cases, style),
    );
  return {
    content: `import { describe, it } from "vitest";\n\n${blocks.join("\n\n")}\n`,
    plan: planSync(specs, [], style.locale),
  };
};

/** The test file that exists, brought in step with the specs */
export const syncedTestFileOf = (
  specs: DeclaredSpec[],
  current: { source: string; testSource: TestSource },
  style: SyncStyle,
): SyncResult => {
  const { source, testSource } = current;
  const plan = planSync(specs, testSource.tests, style.locale);
  const edits = [
    ...plan.renamed.flatMap((renamed) =>
      renameEdits(source, renamed, style.locale),
    ),
    ...plan.removed.map((test) => removeEdit(source, test)),
    ...addEdits(source, testSource, specs, plan.added, style),
  ];
  return {
    content: edits.length === 0 ? undefined : applyEdits(source, edits),
    plan,
  };
};
