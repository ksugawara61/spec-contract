import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-count", {
  "count.open": {
    given: "two open todos and one done",
    when: "count the open todos",
    yields: "the count is 2",
  },
});
