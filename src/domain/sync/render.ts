/**
 * How `spec-contract sync` writes a new test: one `it` per case, whose
 * options carry the spec id in `meta` and whose body starts as comments.
 */
import type { DeclaredCase } from "../source/types.ts";
import { SPEC_META_KEY } from "../spec/meta.ts";
import { phaseLinesOf, testTitleOf } from "./sentence.ts";
import type { SyncStyle } from "./types.ts";

/** The describe name for a feature id: todo-add → TodoAdd */
export const pascalCase = (featureId: string): string =>
  featureId
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join("");

export const describeNameOf = (featureId: string, style: SyncStyle): string =>
  style.describe ?? pascalCase(featureId);

export const renderTest = (
  { specCase, specId }: DeclaredCase,
  indent: string,
  { locale }: SyncStyle,
): string =>
  [
    `${indent}it(${JSON.stringify(testTitleOf(specCase, locale))}, { meta: { ${SPEC_META_KEY}: ${JSON.stringify(specId)} } }, () => {`,
    ...phaseLinesOf(specCase, locale).map((line) => `${indent}  ${line}`),
    `${indent}});`,
  ].join("\n");

export const renderDescribe = (
  name: string,
  cases: DeclaredCase[],
  style: SyncStyle,
): string =>
  [
    `describe(${JSON.stringify(name)}, () => {`,
    cases.map((declared) => renderTest(declared, "  ", style)).join("\n\n"),
    "});",
  ].join("\n");
