/**
 * `scenarioTest`: registers a scenario declared with `defineScenario` as one
 * Playwright test.
 *
 * The test is named with the scenario's description, so the logs say what
 * the scenario is about. Each phase runs as a `test.step` named with its
 * sentence (`Given …`, `When …`, `Then …`), so reports and traces read like
 * the scenario. It depends on `@playwright/test`, so it is a subpath
 * (`spec-contract/playwright`) and never part of the main entry.
 */
import {
  type APIRequestContext,
  type BrowserContext,
  type Page,
  test,
  type TestInfo,
} from "@playwright/test";
import type { Scenario, ScenarioDefinition, ScenarioStep } from "./index.ts";
import { SCENARIO_ANNOTATION_TYPE } from "./meta.ts";

/** What every `run` of a scenario receives last */
export type ScenarioFixtures = {
  context: BrowserContext;
  page: Page;
  request: APIRequestContext;
  testInfo: TestInfo;
};

/** One phase: `desc` is the sentence from the scenario and `run` implements it */
export type ScenarioPhase<Desc extends string, Run> = {
  /** The same sentence as in the scenario */
  desc: Desc;
  /** The implementation of the phase */
  run: Run;
};

type YieldsRun<Result> = (
  result: Awaited<Result>,
  fixtures: ScenarioFixtures,
) => void | Promise<void>;

/** One phase for a single sentence, or `never` when `Yields` is `never` */
type SingleYields<Yields extends string, Run> = {
  [Desc in Yields]: ScenarioPhase<Desc, Run>;
}[Yields];

type YieldsList<Yields extends readonly string[], Run> = {
  [I in keyof Yields]: ScenarioPhase<Yields[I] & string, Run>;
};

/** An array of phases when the step's `yields` is an array, otherwise one phase */
type YieldsPhases<Step extends ScenarioStep, Result> =
  | SingleYields<Extract<Step["yields"], string>, YieldsRun<Result>>
  | YieldsList<Extract<Step["yields"], readonly string[]>, YieldsRun<Result>>;

/**
 * The phases of one step. `when` receives what the previous phase returned,
 * and `yields` receives what `when` returned.
 */
export type ScenarioStepPhases<Step extends ScenarioStep, Previous, Result> = {
  when: ScenarioPhase<
    Step["when"],
    (previous: Awaited<Previous>, fixtures: ScenarioFixtures) => Result
  >;
  yields: YieldsPhases<Step, Result>;
};

/**
 * Takes the remaining steps one at a time, in the declared order.
 *
 * A tuple of steps whose values flow from one to the next cannot be inferred
 * in one array literal, so each step is a call. Once every step is given,
 * `step` is gone, so an extra step fails the typecheck.
 */
export type ScenarioStepBuilder<
  Rest extends readonly ScenarioStep[],
  Previous,
> = Rest extends readonly [
  infer Head extends ScenarioStep,
  ...infer Tail extends readonly ScenarioStep[],
]
  ? {
      step: <Result>(
        phases: ScenarioStepPhases<Head, Previous, Result>,
      ) => ScenarioStepBuilder<Tail, Result>;
    }
  : Record<never, never>;

type AnyScenario = Scenario<string, ScenarioDefinition>;

/**
 * `given` of a scenario, written apart from `scenarioTest`:
 *
 * ```ts
 * export const given = {
 *   desc: "the post list is open",
 *   run: async ({ page }) => postList(page),
 * } as const satisfies ScenarioGivenOf<typeof scenario, PostList>;
 * ```
 *
 * `Given` is what `run` resolves to, which the first step receives.
 */
export type ScenarioGivenOf<S extends AnyScenario, Given> = ScenarioPhase<
  S["given"],
  (fixtures: ScenarioFixtures) => Given | Promise<Given>
>;

/**
 * One step of a scenario, chosen by its `when` sentence and written apart
 * from `scenarioTest`:
 *
 * ```ts
 * export const openFirstPost = {
 *   when: { desc: "open the first post", run: (list) => list.openFirst() },
 *   yields: { desc: "the post's title is shown", run: (post) => post.expectTitle() },
 * } as const satisfies ScenarioStepOf<typeof scenario, "open the first post", PostList, Post>;
 * ```
 *
 * `Previous` is what the previous phase resolved to, and `Result` is what
 * `when` resolves to. A step is chosen by its sentence rather than its
 * position, so adding a step does not shift the others. The order is still
 * checked where the steps are passed to `scenarioTest`.
 */
export type ScenarioStepOf<
  S extends AnyScenario,
  When extends S["steps"][number]["when"],
  Previous,
  Result,
> = ScenarioStepPhases<
  Extract<S["steps"][number], { when: When }>,
  Previous,
  Result | Promise<Result>
>;

export type ScenarioGivenBuilder<Definition extends ScenarioDefinition> = {
  given: <Given>(
    phase: ScenarioPhase<
      Definition["given"],
      (fixtures: ScenarioFixtures) => Given
    >,
  ) => ScenarioStepBuilder<Definition["steps"], Given>;
};

type RuntimePhase = {
  desc: string;
  run: (...args: never[]) => unknown;
};

type RuntimeStep = {
  when: RuntimePhase;
  yields: RuntimePhase | readonly RuntimePhase[];
};

const runPhase = (phase: RuntimePhase, ...args: unknown[]): unknown =>
  (phase.run as (...runArgs: unknown[]) => unknown)(...args);

/**
 * Registers a scenario as one test:
 *
 * ```ts
 * scenarioTest(scenario)
 *   .given({ desc: "the home page is open", run: async ({ page }) => … })
 *   .step({ when: { desc: …, run: … }, yields: { desc: …, run: … } })
 *   .step({ … });
 * ```
 *
 * The test fails at its start when `given` or any step is missing, so a
 * scenario cannot pass half implemented.
 */
export const scenarioTest = <
  ScenarioId extends string,
  Definition extends ScenarioDefinition,
>(
  scenario: Scenario<ScenarioId, Definition>,
): ScenarioGivenBuilder<Definition> => {
  const phases: { given?: RuntimePhase; steps: RuntimeStep[] } = {
    steps: [],
  };

  test(
    scenario.description,
    {
      annotation: {
        description: scenario.scenarioId,
        type: SCENARIO_ANNOTATION_TYPE,
      },
    },
    async ({ context, page, request }, testInfo) => {
      const fixtures: ScenarioFixtures = { context, page, request, testInfo };
      const { given, steps } = phases;
      if (given === undefined || steps.length !== scenario.steps.length) {
        throw new Error(
          `${scenario.scenarioId}: implement given and all ${scenario.steps.length} steps (${steps.length} implemented)`,
        );
      }

      let previous = await test.step(`Given ${scenario.given}`, () =>
        runPhase(given, fixtures));
      for (const step of steps) {
        const result = await test.step(`When ${step.when.desc}`, () =>
          runPhase(step.when, previous, fixtures));
        const yieldsList = Array.isArray(step.yields)
          ? step.yields
          : [step.yields];
        for (const [index, phase] of yieldsList.entries()) {
          await test.step(`${index === 0 ? "Then" : "And"} ${phase.desc}`, () =>
            runPhase(phase, result, fixtures));
        }
        previous = result;
      }
    },
  );

  const stepBuilder = {
    step: (step: RuntimeStep) => {
      phases.steps.push(step);
      return stepBuilder;
    },
  };
  const givenBuilder = {
    given: (given: RuntimePhase) => {
      phases.given = given;
      return stepBuilder;
    },
  };
  return givenBuilder as unknown as ScenarioGivenBuilder<Definition>;
};
