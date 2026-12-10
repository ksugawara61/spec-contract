/**
 * The `annotate()` type that ties a test to a spec id.
 *
 * It is the contract between `specIt` (`./vitest.ts`) and the reporter
 * (`./reporter.ts`), so it lives in a file both can import.
 */
export const SPEC_ANNOTATION_TYPE = "spec";
