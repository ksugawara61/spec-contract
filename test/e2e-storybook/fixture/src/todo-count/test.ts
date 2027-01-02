import { specIt } from "spec-contract/vitest";
import { expect } from "vitest";
import { spec } from "./spec.ts";

specIt(spec, "count.open", {
  given: {
    desc: "two open todos and one done",
    run: () => [{ done: false }, { done: false }, { done: true }],
  },
  when: {
    desc: "count the open todos",
    run: (todos) => todos.filter((todo) => !todo.done).length,
  },
  yields: {
    desc: "the count is 2",
    run: (count) => {
      expect(count).toBe(2);
    },
  },
});
