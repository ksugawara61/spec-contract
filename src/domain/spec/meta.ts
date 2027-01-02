/**
 * How `specIt` tells the reporter which case a test covers: the spec id is
 * stored in the test's `meta`, which vitest passes to reporters as
 * `TestCase.meta()`.
 *
 * `annotate()` would carry it too, but reporters such as GitHub Actions show
 * every annotation, so each test would print its spec id as a notice.
 */
export const SPEC_META_KEY = "specContractCaseId";

export const setSpecCaseId = (meta: object, specId: string): void => {
  Object.assign(meta, { [SPEC_META_KEY]: specId });
};

/**
 * How `specPlay` tells the reporter which case a story covers. A play
 * function cannot reach vitest's test, so it adds a Storybook report
 * (`context.reporting.addReport`) of this type; `@storybook/addon-vitest`
 * copies the story's reports to the test's `meta.reports` once the story
 * has run.
 */
export const SPEC_REPORT_TYPE = "spec-contract";

/** The Storybook report `specPlay` adds once every phase has passed */
export type SpecCaseReport = {
  result: { caseId: string };
  status: "passed";
  type: typeof SPEC_REPORT_TYPE;
  version: 1;
};

export const specCaseReportOf = (caseId: string): SpecCaseReport => ({
  result: { caseId },
  status: "passed",
  type: SPEC_REPORT_TYPE,
  version: 1,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const caseIdOfReport = (report: unknown): string | undefined => {
  if (!isRecord(report) || report["type"] !== SPEC_REPORT_TYPE) return;
  const result = report["result"];
  if (!isRecord(result)) return;
  const caseId = result["caseId"];
  return typeof caseId === "string" ? caseId : undefined;
};

/**
 * The spec id a test covers: `meta.specContractCaseId` (`specIt`), or a
 * spec-contract report in `meta.reports` (`specPlay` through
 * `@storybook/addon-vitest`).
 */
export const specCaseIdOf = (meta: object): string | undefined => {
  const value: unknown = Reflect.get(meta, SPEC_META_KEY);
  if (typeof value === "string") return value;
  const reports: unknown = Reflect.get(meta, "reports");
  if (!Array.isArray(reports)) return;
  return reports.map(caseIdOfReport).find((id) => id !== undefined);
};

/**
 * How `scenarioTest` tells the Playwright reporter which scenario a test
 * covers: an annotation of this type whose description is the scenario id.
 */
export const SCENARIO_ANNOTATION_TYPE = "spec-contract-scenario";

/** Whether a test is a story run by `@storybook/addon-vitest`, which sets `meta.storyId` */
export const isStoryMeta = (meta: object): boolean =>
  typeof Reflect.get(meta, "storyId") === "string";
