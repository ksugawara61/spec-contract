import { expect } from "@playwright/test";
import { scenarioTest } from "spec-contract/playwright";
import { scenario } from "./scenario";

const LIST = `<ul><li><a href="#post">Hello</a></li></ul>`;

scenarioTest(scenario)
  .given({
    desc: "the post list is open",
    run: async ({ page }) => {
      await page.setContent(LIST);
      return { title: "Hello" };
    },
  })
  .step({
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
  })
  .step({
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
  });
