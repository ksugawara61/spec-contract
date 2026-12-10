import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-add", {
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: ["the todo is created", "the title is cleared"],
  },
});
