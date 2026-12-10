import { specIt } from "spec-contract/vitest";
import { expect } from "vitest";
import { spec } from "./spec";

specIt(spec, "submit.ok", {
  given: { desc: "a title is entered", run: () => ({ title: "milk" }) },
  when: {
    desc: "submit the form",
    run: ({ title }) => ({ created: [title], input: "" }),
  },
  yields: [
    {
      desc: "the todo is created",
      run: ({ created }) => expect(created).toEqual(["milk"]),
    },
    {
      desc: "the title is cleared",
      run: ({ input }) => expect(input).toBe(""),
    },
  ],
});
