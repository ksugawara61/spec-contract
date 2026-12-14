// Checked by tsc only: every line marked below must fail the typecheck.
import {
  type ScenarioGivenOf,
  type ScenarioStepOf,
  scenarioTest,
} from "spec-contract/playwright";
import { scenario } from "./scenario";

scenarioTest(scenario).given({
  // @ts-expect-error the sentence must equal the scenario's
  desc: "a different sentence",
  run: () => 1,
});

const afterGiven = scenarioTest(scenario).given({
  desc: "the post list is open",
  run: () => ({ title: "Hello" }),
});

afterGiven.step({
  when: {
    desc: "open the first post",
    // @ts-expect-error the previous phase returned { title }, not a number
    run: (list: number) => list,
  },
  yields: { desc: "the post's title is shown", run: () => {} },
});

afterGiven.step({
  // @ts-expect-error steps come in the declared order
  when: { desc: "go back to the list", run: () => "" },
  yields: { desc: "the post's title is shown", run: () => {} },
});

const afterSteps = afterGiven
  .step({
    when: { desc: "open the first post", run: () => 1 },
    yields: { desc: "the post's title is shown", run: () => {} },
  })
  .step({
    when: { desc: "go back to the list", run: () => 2 },
    yields: [
      { desc: "the list is shown", run: () => {} },
      { desc: "the post is marked as read", run: () => {} },
    ],
  });

// @ts-expect-error every step is given, so there is no more step
afterSteps.step;

// Phases written apart from scenarioTest, with ScenarioGivenOf / ScenarioStepOf

export const wrongGiven = {
  // @ts-expect-error the sentence must equal the scenario's given
  desc: "a different sentence",
  run: () => ({ title: "Hello" }),
} as const satisfies ScenarioGivenOf<typeof scenario, { title: string }>;

export const wrongGivenValue = {
  desc: "the post list is open",
  // @ts-expect-error run must resolve to the declared Given
  run: async () => 1,
} as const satisfies ScenarioGivenOf<typeof scenario, { title: string }>;

export const wrongYields = {
  when: { desc: "open the first post", run: (list) => list.title },
  // @ts-expect-error the yields sentence must match the chosen step
  yields: { desc: "the list is shown", run: () => {} },
} as const satisfies ScenarioStepOf<
  typeof scenario,
  "open the first post",
  { title: string },
  string
>;

export type UnknownStep = ScenarioStepOf<
  typeof scenario,
  // @ts-expect-error the step is chosen by a sentence of the scenario
  "a different sentence",
  unknown,
  string
>;

export const usedOutOfOrder = {
  when: { desc: "go back to the list", run: () => "" },
  yields: [
    { desc: "the list is shown", run: () => {} },
    { desc: "the post is marked as read", run: () => {} },
  ],
} as const satisfies ScenarioStepOf<
  typeof scenario,
  "go back to the list",
  unknown,
  string
>;

// @ts-expect-error a step written apart still has to come in the declared order
afterGiven.step(usedOutOfOrder);
