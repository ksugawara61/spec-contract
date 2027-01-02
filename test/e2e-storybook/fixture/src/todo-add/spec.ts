import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-add", {
  "render.form": {
    when: "open the add form",
    yields: "a title field is shown",
  },
  "submit.empty": {
    when: "submit without a title",
    yields: "an error is shown",
  },
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: ["onSubmit receives the title", "the field is cleared"],
  },
});
