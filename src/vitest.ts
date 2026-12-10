/**
 * `specIt`: registers a case of a spec as a vitest test, written in the same
 * given / when / yields phases as the spec.
 *
 * It names the test with `formatSpecCase` and stores the case's spec id in the
 * test's meta for the reporter, so neither can be forgotten or mistyped.
 * It depends on vitest, so it is a subpath (`spec-contract/vitest`) and never
 * part of the main entry.
 */
import { it, type TestContext } from "vitest";
import {
  formatSpecCase,
  type Spec,
  type SpecCase,
  type SpecCases,
} from "./index.ts";
import { setSpecCaseId } from "./meta.ts";

/**
 * One phase: `desc` is the sentence from the spec and `run` implements it.
 *
 * `desc` is typed as the spec's literal, so the two cannot drift apart.
 * It is named `desc` so that, with keys sorted alphabetically, the sentence
 * comes right above its implementation.
 */
export type SpecItPhase<Desc extends string, Run> = {
  /** The same sentence as in the spec */
  desc: Desc;
  /** The implementation of the phase */
  run: Run;
};

/**
 * Makes the `given` phase required when the case declares `given`, and
 * forbids it otherwise.
 *
 * Type arguments cannot be inferred from inside a conditional type, so the
 * return type of `given` is inferred from the optional property in
 * `SpecItPhaseBodies`; this type only adds whether it is required.
 */
type GivenPhaseRequirement<Case extends SpecCase> = Case extends {
  given: string;
}
  ? { given: SpecItPhase<Case["given"], unknown> }
  : { given?: never };

type YieldsRunFn<When, Given> = (
  when: Awaited<When>,
  given: Awaited<Given>,
  ctx: TestContext,
) => void | Promise<void>;

/**
 * One phase for a single sentence, or `never` when `Yields` is `never`.
 * Indexing a mapped type gives `never` without a conditional type.
 */
type SinglePhase<Yields extends string, RunFn> = {
  [Desc in Yields]: SpecItPhase<Desc, RunFn>;
}[Yields];

type MapYieldsToPhases<Yields extends readonly string[], RunFn> = {
  [I in keyof Yields]: SpecItPhase<Yields[I] & string, RunFn>;
};

/**
 * An array of phases when the case's `yields` is an array, otherwise one phase.
 *
 * It is a union of both shapes rather than a conditional type: under a
 * conditional type, the `run` functions in an array lose their contextual
 * type while `When` is still being inferred, so a destructured parameter such
 * as `run: ({ created }) => …` fails to typecheck. The shape that does not
 * apply is `never`.
 */
type YieldsPhase<Case extends SpecCase, When, Given> =
  | SinglePhase<Extract<Case["yields"], string>, YieldsRunFn<When, Given>>
  | MapYieldsToPhases<
      Extract<Case["yields"], readonly string[]>,
      YieldsRunFn<When, Given>
    >;

/**
 * The phases of one case, without the `given` requirement.
 *
 * Every `run` receives vitest's test context last.
 * `yields` sees only the result of `when` and the return value of `given`.
 */
type SpecItPhaseBodies<Case extends SpecCase, Given, When> = {
  /** The precondition. Allowed, and then required, only when the case declares `given` */
  given?: SpecItPhase<Case["given"] & string, (ctx: TestContext) => Given>;
  /** The action. Put the render here when rendering is the action */
  when: SpecItPhase<
    Case["when"],
    (given: Awaited<Given>, ctx: TestContext) => When
  >;
  /** The observable outcome (Gherkin's Then) */
  yields: YieldsPhase<Case, When, Given>;
};

/** The phases of one case. `given` is required when the case declares it */
export type SpecItPhases<
  Case extends SpecCase,
  Given,
  When,
> = SpecItPhaseBodies<Case, Given, When> & GivenPhaseRequirement<Case>;

/**
 * Registers a case of a spec as one test.
 *
 * Without `given` in the case, `when` and `yields` receive `undefined` as
 * the given value (`Given` has no inference candidate and falls back to its
 * default).
 */
const specItCase = <
  FeatureId extends string,
  Cases extends SpecCases,
  Key extends keyof Cases & string,
  Given = undefined,
  When = unknown,
>(
  spec: Spec<FeatureId, Cases>,
  key: Key,
  phases: SpecItPhases<Cases[Key], Given, When>,
): void => {
  // The intersection with an unresolved conditional type collapses the
  // properties to never, so read them through the body type.
  const { given, when, yields } = phases as SpecItPhaseBodies<
    Cases[Key],
    Given,
    When
  >;

  it(formatSpecCase(spec.cases[key]), async (ctx) => {
    setSpecCaseId(ctx.task.meta, spec.caseId(key));
    // Without given, Given resolves to undefined, as the caller's type says.
    const givenResult = (await given?.run(ctx)) as Awaited<Given>;
    const whenResult = await when.run(givenResult, ctx);
    const yieldsList = Array.isArray(yields) ? yields : [yields];
    for (const y of yieldsList) {
      await y.run(whenResult, givenResult, ctx);
    }
  });
};

/**
 * One row of `specIt.each`. `name` tells the rows' tests apart and is
 * appended to the case's sentence.
 */
export type SpecItEachRow = { name: string };

type YieldsEachRunFn<Row extends SpecItEachRow, When, Given> = (
  row: Row,
  when: Awaited<When>,
  given: Awaited<Given>,
  ctx: TestContext,
) => void | Promise<void>;

type YieldsEachPhase<
  Case extends SpecCase,
  Row extends SpecItEachRow,
  When,
  Given,
> =
  | SpecItPhase<
      Extract<Case["yields"], string>,
      YieldsEachRunFn<Row, When, Given>
    >
  | MapYieldsToPhases<
      Extract<Case["yields"], readonly string[]>,
      YieldsEachRunFn<Row, When, Given>
    >;

/** Same as `SpecItPhaseBodies`, but every `run` receives the row first */
type SpecItEachPhaseBodies<
  Case extends SpecCase,
  Row extends SpecItEachRow,
  Given,
  When,
> = {
  given?: SpecItPhase<
    Case["given"] & string,
    (row: Row, ctx: TestContext) => Given
  >;
  when: SpecItPhase<
    Case["when"],
    (row: Row, given: Awaited<Given>, ctx: TestContext) => When
  >;
  yields: YieldsEachPhase<Case, Row, When, Given>;
};

export type SpecItEachPhases<
  Case extends SpecCase,
  Row extends SpecItEachRow,
  Given,
  When,
> = SpecItEachPhaseBodies<Case, Row, Given, When> & GivenPhaseRequirement<Case>;

/**
 * Runs one case of a spec over several rows of data, one test per row.
 *
 * Every row covers the same spec id; the case counts as covered when any
 * of them passes.
 *
 * It is curried like `it.each`: `spec` and `key` come first, so `Cases[Key]`
 * is a concrete type by the time `phases` is checked. Passing them all at
 * once makes an explicit `row` parameter in `given.run` drop the inference of
 * `Given` to its default.
 */
export const specItEach = <
  FeatureId extends string,
  Cases extends SpecCases,
  Key extends keyof Cases & string,
>(
  spec: Spec<FeatureId, Cases>,
  key: Key,
) => {
  const baseSentence = formatSpecCase(spec.cases[key]);

  return <Row extends SpecItEachRow, Given = undefined, When = unknown>(
    rows: readonly Row[],
    phases: SpecItEachPhases<Cases[Key], Row, Given, When>,
  ): void => {
    const { given, when, yields } = phases as SpecItEachPhaseBodies<
      Cases[Key],
      Row,
      Given,
      When
    >;

    for (const row of rows) {
      it(`${baseSentence} / ${row.name}`, async (ctx) => {
        setSpecCaseId(ctx.task.meta, spec.caseId(key));
        const givenResult = (await given?.run(row, ctx)) as Awaited<Given>;
        const whenResult = await when.run(row, givenResult, ctx);
        const yieldsList = Array.isArray(yields) ? yields : [yields];
        for (const y of yieldsList) {
          await y.run(row, whenResult, givenResult, ctx);
        }
      });
    }
  };
};

export const specIt = Object.assign(specItCase, { each: specItEach });

/** Re-exported so that loading this entry also types `meta.specContractCaseId` */
export type { SpecContractTaskMeta } from "./vitest-meta.ts";
