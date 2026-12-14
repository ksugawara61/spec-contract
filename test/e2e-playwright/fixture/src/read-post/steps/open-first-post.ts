import { expect } from "@playwright/test";
import type { ScenarioStepOf } from "spec-contract/playwright";
import type { PostList } from "../given";
import type { scenario } from "../scenario";

export type Post = { title: string };

export const openFirstPost = {
  when: {
    desc: "open the first post",
    run: async (list, { page }) => {
      await page.setContent(`<h1>${list.title}</h1>`);
      return { title: list.title };
    },
  },
  yields: {
    desc: "the post's title is shown",
    run: async (post, { page }) => {
      await expect(page.getByRole("heading")).toHaveText(post.title);
    },
  },
} as const satisfies ScenarioStepOf<
  typeof scenario,
  "open the first post",
  PostList,
  Post
>;
