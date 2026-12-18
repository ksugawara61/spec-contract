/**
 * `scenarioTest`: registers a scenario declared with `defineScenario` as one
 * Playwright test.
 *
 * The test is named with the scenario's description, so the logs say what
 * the scenario is about. Each phase runs as a `test.step` named with its
 * sentence (`Given …`, `When …`, `Then …`), so reports and traces read like
 * the scenario.
 */
import { test } from "@playwright/test";
import { SCENARIO_ANNOTATION_TYPE } from "../../domain/spec/meta.ts";
import type {
  Scenario,
  ScenarioDefinition,
} from "../../domain/spec/scenario.ts";
import type {
  ScenarioFixtures,
  ScenarioGivenBuilder,
} from "./scenario-types.ts";

type RuntimePhase = {
  desc: string;
  run: (...args: never[]) => unknown;
};

type RuntimeStep = {
  when: RuntimePhase;
  yields: RuntimePhase | readonly RuntimePhase[];
};

type RuntimePhases = { given?: RuntimePhase; steps: RuntimeStep[] };

const runPhase = (phase: RuntimePhase, ...args: unknown[]): unknown =>
  (phase.run as (...runArgs: unknown[]) => unknown)(...args);

/** Runs one step: its `when`, then each of its `yields` on what `when` returned */
const runStep = async (
  step: RuntimeStep,
  previous: unknown,
  fixtures: ScenarioFixtures,
): Promise<unknown> => {
  const result = await test.step(`When ${step.when.desc}`, () =>
    runPhase(step.when, previous, fixtures));
  const yieldsList = Array.isArray(step.yields) ? step.yields : [step.yields];
  for (const [index, phase] of yieldsList.entries()) {
    await test.step(`${index === 0 ? "Then" : "And"} ${phase.desc}`, () =>
      runPhase(phase, result, fixtures));
  }
  return result;
};

/** Runs `given` and every step in order, each on what the previous returned */
const runScenario = async (
  scenario: Scenario<string, ScenarioDefinition>,
  { given, steps }: RuntimePhases,
  fixtures: ScenarioFixtures,
): Promise<void> => {
  if (given === undefined || steps.length !== scenario.steps.length) {
    throw new Error(
      `${scenario.scenarioId}: implement given and all ${scenario.steps.length} steps (${steps.length} implemented)`,
    );
  }
  let previous = await test.step(`Given ${scenario.given}`, () =>
    runPhase(given, fixtures));
  for (const step of steps) {
    previous = await runStep(step, previous, fixtures);
  }
};

/** Collects `given` and the steps into `phases`, one call at a time */
const builderOf = (phases: RuntimePhases) => {
  const stepBuilder = {
    step: (step: RuntimeStep) => {
      phases.steps.push(step);
      return stepBuilder;
    },
  };
  return {
    given: (given: RuntimePhase) => {
      phases.given = given;
      return stepBuilder;
    },
  };
};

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
  const phases: RuntimePhases = { steps: [] };
  test(
    scenario.description,
    {
      annotation: {
        description: scenario.scenarioId,
        type: SCENARIO_ANNOTATION_TYPE,
      },
    },
    async ({ context, page, request }, testInfo) =>
      runScenario(scenario, phases, { context, page, request, testInfo }),
  );
  return builderOf(phases) as unknown as ScenarioGivenBuilder<Definition>;
};
