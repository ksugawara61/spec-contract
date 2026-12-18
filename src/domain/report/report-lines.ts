/**
 * What a reporter prints at the end of a run: a summary and the ids to fix.
 */
import { hasViolation } from "./build-report.ts";
import type { SpecCoverageReport } from "./types.ts";

export type ReportWording = {
  title: string;
  /** Rows of the summary, as label and value */
  summary: (report: SpecCoverageReport) => [string, number | string][];
  uncovered: string;
  unknown: string;
  allCovered: string;
};

const idLineOf = (id: string, sentences: Record<string, string>) => {
  const sentence = sentences[id];
  return sentence === undefined ? `  - ${id}` : `  - ${id}: ${sentence}`;
};

const sectionOf = (
  heading: string,
  ids: string[],
  sentences: Record<string, string>,
): string[] =>
  ids.length === 0
    ? []
    : ["", heading, ...ids.map((id) => idLineOf(id, sentences))];

const summaryLinesOf = (rows: [string, number | string][]): string[] => {
  const width = Math.max(...rows.map(([label]) => label.length)) + 1;
  return rows.map(([label, value]) => `${label.padEnd(width)}${value}`);
};

export const reportLinesOf = (
  report: SpecCoverageReport,
  wording: ReportWording,
): string[] => [
  "",
  wording.title,
  "=".repeat(50),
  ...summaryLinesOf(wording.summary(report)),
  ...sectionOf(wording.uncovered, report.uncovered, report.sentences),
  ...sectionOf(wording.unknown, report.unknown, report.sentences),
  ...(hasViolation(report) ? [] : ["", wording.allCovered]),
  "",
];
