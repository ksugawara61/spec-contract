/**
 * `specIt`: registers a case of a spec as a vitest test, written in the same
 * given / when / yields phases as the spec.
 *
 * It names the test with `formatSpecCase` and stores the case's spec id in the
 * test's meta for the reporter, so neither can be forgotten or mistyped.
 */
import { it, type TestContext } from "vitest";
import { setSpecCaseId } from "../../domain/spec/meta.ts";
import {
  type GivenPhaseRequirement,
  runPhases,
  type SpecPhase,
  type SpecPhaseBodies,
  type SpecPhases,
  type YieldsPhase,
} from "../../domain/spec/phases.ts";
import {
  formatSpecCase,
  type Spec,
  type SpecCase,
  type SpecCases,
} from "../../domain/spec/spec.ts";

/** One phase: `desc` is the sentence from the spec and `run` implements it. */
export type SpecItPhase<Desc extends string, Run> = SpecPhase<Desc, Run>;

/**
 * The phases of one case. `given` is required when the case declares it.
 * Every `run` receives vitest's test context last.
 */
export type SpecItPhases<Case extends SpecCase, Given, When> = SpecPhases<
  Case,
  Given,
  When,
  TestContext
>;

type SpecItPhaseBodies<Case extends SpecCase, Given, When> = SpecPhaseBodies<
  Case,
  Given,
  When,
  TestContext
>;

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
  const bodies = phases as SpecItPhaseBodies<Cases[Key], Given, When>;

  it(formatSpecCase(spec.cases[key]), async (ctx) => {
    setSpecCaseId(ctx.task.meta, spec.caseId(key));
    await runPhases(bodies, ctx);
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
  yields: YieldsPhase<Case, YieldsEachRunFn<Row, When, Given>>;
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
