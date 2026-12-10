import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-edit", {
  "save.ok": { when: "save the todo", yields: "the todo is updated" },
});
