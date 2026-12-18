/**
 * Text edits that add tests for new cases to a test file that already
 * exists: into the describe that tests the feature, or into a new describe.
 */
import type {
  DeclaredCase,
  DeclaredSpec,
  DescribeBlock,
  TestSource,
} from "../source/types.ts";
import { lineStartOf } from "./edits.ts";
import { describeNameOf, renderDescribe, renderTest } from "./render.ts";
import type { Edit, SyncStyle } from "./types.ts";

/** The describe a new case goes into: the one testing its feature, else one named for it, else the first */
const targetDescribe = (
  describes: DescribeBlock[],
  featureId: string,
  name: string,
): DescribeBlock | undefined =>
  describes.find(({ specIds }) =>
    specIds.some((id) => id.startsWith(`${featureId}.`)),
  ) ??
  describes.find((describe) => describe.name === name) ??
  describes[0];

const insertEdit = (
  source: string,
  describe: DescribeBlock,
  cases: DeclaredCase[],
  style: SyncStyle,
): Edit => {
  const tests = cases
    .map((declared) => renderTest(declared, `${describe.indent}  `, style))
    .join("\n\n");
  const lineStart = lineStartOf(source, describe.closingBrace);
  const onOwnLine =
    source.slice(lineStart, describe.closingBrace).trim() === "";
  const hasTests =
    source.slice(describe.openingBrace + 1, lineStart).trim() !== "";
  return onOwnLine
    ? {
        end: lineStart,
        start: lineStart,
        text: `${hasTests ? "\n" : ""}${tests}\n`,
      }
    : {
        end: describe.closingBrace,
        start: describe.closingBrace,
        text: `\n${tests}\n${describe.indent}`,
      };
};

const newDescribeEdit = (
  source: string,
  name: string,
  cases: DeclaredCase[],
  style: SyncStyle,
): Edit => ({
  end: source.length,
  start: source.length,
  text: `${source.endsWith("\n") ? "" : "\n"}\n${renderDescribe(name, cases, style)}\n`,
});

const importEdit = (
  testSource: TestSource,
  needed: string[],
): Edit | undefined => {
  const { vitestImport } = testSource;
  const missing = needed.filter((name) => !vitestImport?.names.includes(name));
  if (missing.length === 0 || vitestImport?.specifiersRange === undefined) {
    // No import from vitest: the project uses vitest's globals.
    return undefined;
  }
  return {
    end: vitestImport.specifiersRange.end,
    start: vitestImport.specifiersRange.end,
    text: missing.map((name) => `, ${name}`).join(""),
  };
};

type FeatureEdit = { edit: Edit; createsDescribe: boolean };

const featureEditOf = (
  source: string,
  testSource: TestSource,
  spec: DeclaredSpec,
  cases: DeclaredCase[],
  style: SyncStyle,
): FeatureEdit => {
  const name = describeNameOf(spec.featureId, style);
  const describe = targetDescribe(testSource.describes, spec.featureId, name);
  return describe === undefined
    ? {
        createsDescribe: true,
        edit: newDescribeEdit(source, name, cases, style),
      }
    : {
        createsDescribe: false,
        edit: insertEdit(source, describe, cases, style),
      };
};

export const addEdits = (
  source: string,
  testSource: TestSource,
  specs: DeclaredSpec[],
  added: DeclaredCase[],
  style: SyncStyle,
): Edit[] => {
  const addedIds = new Set(added.map(({ specId }) => specId));
  const featureEdits = specs.flatMap((spec) => {
    const cases = spec.cases.filter(({ specId }) => addedIds.has(specId));
    return cases.length === 0
      ? []
      : [featureEditOf(source, testSource, spec, cases, style)];
  });
  const createsDescribe = featureEdits.some((item) => item.createsDescribe);
  const imports = importEdit(
    testSource,
    createsDescribe ? ["describe", "it"] : ["it"],
  );
  const edits = featureEdits.map(({ edit }) => edit);
  return imports === undefined ? edits : [imports, ...edits];
};
