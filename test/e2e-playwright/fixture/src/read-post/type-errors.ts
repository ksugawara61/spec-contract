// Checked by tsc only: every line marked below must fail the typecheck.
import { scenarioTest } from "spec-contract/playwright";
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
