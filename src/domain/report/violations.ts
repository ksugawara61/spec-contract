/**
 * What the `spec-contract` command prints for a report that fails: every
 * violation, grouped by feature, under a heading that says how to fix it.
 */
import type { SpecCoverageReport } from "./types.ts";

const featureIdOf = (specId: string): string => specId.split(".")[0] ?? "";

const groupByFeature = (specIds: string[]): Map<string, string[]> =>
  specIds.reduce((grouped, specId) => {
    const featureId = featureIdOf(specId);
    grouped.set(featureId, [...(grouped.get(featureId) ?? []), specId]);
    return grouped;
  }, new Map<string, string[]>());

const specLineOf = (specId: string, sentences: Record<string, string>) => {
  const sentence = sentences[specId];
  return sentence === undefined
    ? `    - ${specId}`
    : `    - ${specId}: ${sentence}`;
};

const violationLinesOf = (
  heading: string,
  specIds: string[],
  sentences: Record<string, string>,
): string[] => [
  heading,
  ...[...groupByFeature(specIds)].flatMap(([featureId, ids]) => [
    `  ${featureId}:`,
    ...ids.map((specId) => specLineOf(specId, sentences)),
  ]),
];

/**
 * Returns the lines that explain every violation, grouped by feature, or an
 * empty array when there is none. Each heading says how to fix it.
 */
export const evaluateSpecReport = (report: SpecCoverageReport): string[] => {
  const sentences = report.sentences ?? {};
  return [
    ...(report.uncovered.length > 0
      ? violationLinesOf(
          "❌ Uncovered spec cases (write a test with specIt for each):",
          report.uncovered,
          sentences,
        )
      : []),
    ...(report.unknown.length > 0
      ? violationLinesOf(
          "❌ Unknown spec ids (declare them in a spec file, or fix the id in the test):",
          report.unknown,
          sentences,
        )
      : []),
  ];
};
