import { expect } from "@playwright/test";
import type { ScenarioStepOf } from "spec-contract/playwright";
import { LIST } from "../given";
import type { scenario } from "../scenario";
import type { Post } from "./open-first-post";

export const goBackToList = {
  when: {
    desc: "go back to the list",
    run: async (post, { page }) => {
      await page.setContent(`${LIST}<p>read: ${post.title}</p>`);
      return post.title;
    },
  },
  yields: [
    {
      desc: "the list is shown",
      run: async (_title, { page }) => {
        await expect(page.getByRole("list")).toBeVisible();
      },
    },
    {
      desc: "the post is marked as read",
      run: async (title, { page }) => {
        await expect(page.getByText(`read: ${title}`)).toBeVisible();
      },
    },
  ],
} as const satisfies ScenarioStepOf<
  typeof scenario,
  "go back to the list",
  Post,
  string
>;
