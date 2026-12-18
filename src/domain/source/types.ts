import type { ScenarioStep } from "../spec/scenario.ts";
/**
 * What the parsers read from source files without running them: the cases a
 * spec file declares, the scenarios a scenario file declares, and the tests
 * `spec-contract sync` manages in a test file.
 */
import type { SpecCase } from "../spec/spec.ts";

export type DeclaredCase = {
  key: string;
  specId: string;
  specCase: SpecCase;
};

export type DeclaredSpec = {
  featureId: string;
  cases: DeclaredCase[];
};

export type DeclaredScenario = {
  scenarioId: string;
  description: string;
  given: string;
  steps: ScenarioStep[];
};

export type Range = { start: number; end: number };

export type ManagedTest = {
  specId: string;
  title: string;
  /** The title's string literal */
  titleRange: Range;
  /** The whole statement, to remove the test */
  statementRange: Range;
  /** Inside the braces of the test function */
  bodyRange: Range;
  /** True while the body holds only comments, as generated */
  isSkeleton: boolean;
};

export type DescribeBlock = {
  name: string;
  /** Where the describe callback's braces are */
  openingBrace: number;
  closingBrace: number;
  /** The indent of the describe call itself */
  indent: string;
  specIds: string[];
};

export type VitestImport = {
  names: string[];
  /** The `{ … }` of the import, to rewrite it */
  specifiersRange: Range | undefined;
};

export type TestSource = {
  tests: ManagedTest[];
  describes: DescribeBlock[];
  vitestImport: VitestImport | undefined;
};
