import { defineScenario } from "spec-contract";

export const scenario = defineScenario("read-post", {
  description: "open a post from the list",
  given: "the post list is open",
  steps: [
    { when: "open the first post", yields: "the post's title is shown" },
    {
      when: "go back to the list",
      yields: ["the list is shown", "the post is marked as read"],
    },
  ],
});
