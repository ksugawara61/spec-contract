/**
 * Text edits on a test file that already exists: renaming a test, removing
 * one, and applying the edits.
 */
import type { ManagedTest } from "../source/types.ts";
import { phaseLinesOf, type SyncLocale, testTitleOf } from "./sentence.ts";
import type { Edit, SyncPlan } from "./types.ts";

export const lineStartOf = (source: string, offset: number): number =>
  source.lastIndexOf("\n", offset - 1) + 1;

export const renameEdits = (
  source: string,
  { declared, test }: SyncPlan["renamed"][number],
  locale: SyncLocale,
): Edit[] => {
  const title: Edit = {
    ...test.titleRange,
    text: JSON.stringify(testTitleOf(declared.specCase, locale)),
  };
  if (!test.isSkeleton) return [title];
  const indent = /^[ \t]*/.exec(
    source.slice(lineStartOf(source, test.statementRange.start)),
  )?.[0];
  const lines = phaseLinesOf(declared.specCase, locale).map(
    (line) => `${indent}  ${line}`,
  );
  return [
    title,
    { ...test.bodyRange, text: `\n${lines.join("\n")}\n${indent}` },
  ];
};

export const removeEdit = (source: string, test: ManagedTest): Edit => {
  const start = lineStartOf(source, test.statementRange.start);
  const lineEnd = source.indexOf("\n", test.statementRange.end);
  const end = lineEnd === -1 ? source.length : lineEnd + 1;
  // Also drop the blank line the test leaves behind.
  const blankBefore =
    start > 0 &&
    source.slice(lineStartOf(source, start - 1), start).trim() === "";
  return {
    end,
    start: blankBefore ? lineStartOf(source, start - 1) : start,
    text: "",
  };
};

export const applyEdits = (source: string, edits: Edit[]): string =>
  edits
    .toSorted((a, b) => b.start - a.start || b.end - a.end)
    .reduce(
      (text, { end, start, text: replacement }) =>
        text.slice(0, start) + replacement + text.slice(end),
      source,
    );
