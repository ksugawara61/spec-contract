/**
 * `spec-contract/playwright`: registers a scenario as one Playwright test.
 * It depends on `@playwright/test`, so it is a subpath and never part of the
 * main entry.
 */
import { scenarioTest as scenarioTestOf } from "./runner/playwright/scenario-test.ts";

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
export const scenarioTest = scenarioTestOf;

export type {
  ScenarioFixtures,
  ScenarioGivenBuilder,
  ScenarioGivenOf,
  ScenarioPhase,
  ScenarioStepBuilder,
  ScenarioStepOf,
  ScenarioStepPhases,
} from "./runner/playwright/scenario-types.ts";
