/**
 * The bundler-safe entry point: it imports only the domain layer, which
 * imports nothing, so a spec.ts can be loaded by Storybook, a browser bundle
 * or any test runner without pulling in vitest or Node.js modules.
 * `oxlint.config.ts` enforces this with `file-contract`.
 */
import {
  defineScenario as defineScenarioOf,
  formatScenarioStep as formatScenarioStepOf,
} from "./domain/spec/scenario.ts";
import {
  defineSpec as defineSpecOf,
  formatSpecCase as formatSpecCaseOf,
} from "./domain/spec/spec.ts";

/**
 * Declares the spec of one feature.
 *
 * Every sentence keeps its literal type. `specIt` requires the sentences in a
 * test to equal these literals, so editing only one side fails the typecheck.
 */
export const defineSpec = defineSpecOf;

/**
 * Formats one case as a single line, such as
 * `Given … / When … / Then … / And …`.
 */
export const formatSpecCase = formatSpecCaseOf;

/**
 * Declares one end-to-end scenario: a starting point and a chain of
 * When / Then steps. `scenarioTest` (`spec-contract/playwright`) requires the
 * test to repeat its sentences in the same order.
 */
export const defineScenario = defineScenarioOf;

/** Formats one step as `When … / Then … / And …`. */
export const formatScenarioStep = formatScenarioStepOf;

export type {
  Scenario,
  ScenarioDefinition,
  ScenarioStep,
} from "./domain/spec/scenario.ts";
export type { Spec, SpecCase, SpecCases } from "./domain/spec/spec.ts";
