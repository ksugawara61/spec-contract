/**
 * Types `meta.specContractCaseId` on vitest's tests, so
 * `it("…", { meta: { specContractCaseId: "…" } }, …)` typechecks.
 * `spec-contract/vitest` and `spec-contract/reporter` load it.
 */
export type SpecContractTaskMeta = {
  /** The spec id of the case the test covers */
  specContractCaseId?: string;
};

declare module "vitest" {
  interface TaskMeta extends SpecContractTaskMeta {}
}
