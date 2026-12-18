/**
 * The JSON report the reporters write and the `spec-contract` command reads.
 * A vitest reporter that throws cannot fail a run, so the reporter only
 * collects, and the command decides and exits with 1.
 */
export type SpecCoverageMode = "full" | "related";

export type SpecCoverageReport = {
  mode: SpecCoverageMode;
  specFiles: string[];
  satisfied: string[];
  uncovered: string[];
  unknown: string[];
  /**
   * Spec id → sentence (`formatSpecCase`), for the declared cases only.
   * Unknown ids have no sentence.
   */
  sentences: Record<string, string>;
};
