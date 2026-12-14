import type { ScenarioGivenOf } from "spec-contract/playwright";
import type { scenario } from "./scenario";

export const LIST = `<ul><li><a href="#post">Hello</a></li></ul>`;

export type PostList = { title: string };

export const given = {
  desc: "the post list is open",
  run: async ({ page }) => {
    await page.setContent(LIST);
    return { title: "Hello" };
  },
} as const satisfies ScenarioGivenOf<typeof scenario, PostList>;
