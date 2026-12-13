import { defineScenario } from "spec-contract";

export const scenario = defineScenario("write-post", {
  description: "write a new post",
  given: "the editor is open",
  steps: [{ when: "publish the post", yields: "the post is in the list" }],
});
