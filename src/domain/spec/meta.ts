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

export const specCaseIdOf = (meta: object): string | undefined => {
  const value: unknown = Reflect.get(meta, SPEC_META_KEY);
  return typeof value === "string" ? value : undefined;
};

/**
 * How `scenarioTest` tells the Playwright reporter which scenario a test
 * covers: an annotation of this type whose description is the scenario id.
 */
export const SCENARIO_ANNOTATION_TYPE = "spec-contract-scenario";
