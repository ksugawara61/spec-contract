/**
 * A scenario: an end-to-end journey, as a starting point and a chain of
 * When / Then steps. The main entry (`spec-contract`) exposes it.
 */
import { formatSpecCase } from "./spec.ts";

/**
 * One step of a scenario: an action and what it yields.
 *
 * An end-to-end scenario is a chain of these, run in order on one page.
 */
export type ScenarioStep = {
  /** The action. One per step. */
  when: string;
  /** The observable outcome (Gherkin's Then). Use an array for several outcomes. */
  yields: string | readonly string[];
};

export type ScenarioDefinition = {
  /** What the scenario is about, in one line. It names the test and shows in the logs. */
  description: string;
  /** Where the scenario starts. Required: a scenario always starts somewhere. */
  given: string;
  /** The steps, in order. At least one. */
  steps: readonly [ScenarioStep, ...ScenarioStep[]];
};

export type Scenario<
  ScenarioId extends string,
  Definition extends ScenarioDefinition,
> = Definition & { scenarioId: ScenarioId };

/**
 * Declares one end-to-end scenario: a starting point and a chain of
 * When / Then steps, such as a user's journey through several pages.
 *
 * Like `defineSpec`, every sentence keeps its literal type, and
 * `scenarioTest` (`spec-contract/playwright`) requires the test to repeat
 * them in the same order.
 */
export const defineScenario = <
  ScenarioId extends string,
  const Definition extends ScenarioDefinition,
>(
  scenarioId: ScenarioId,
  definition: Definition,
): Scenario<ScenarioId, Definition> => ({ ...definition, scenarioId });

/** Formats one step as `When … / Then … / And …`. */
export const formatScenarioStep = ({ when, yields }: ScenarioStep): string =>
  formatSpecCase({ when, yields });
