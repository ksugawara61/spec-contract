import type { Meta, StoryObj } from "@storybook/react-vite";
import { specPlay } from "spec-contract/storybook";
import { expect, fn } from "storybook/test";
import { TodoForm } from "./form.tsx";
import { spec } from "./spec.ts";

const meta = {
  args: { onSubmit: fn() },
  component: TodoForm,
} satisfies Meta<typeof TodoForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const RenderForm: Story = {
  play: specPlay(spec, "render.form", {
    when: {
      desc: "open the add form",
      run: (_, { canvas }) => canvas.getByLabelText("Title"),
    },
    yields: {
      desc: "a title field is shown",
      run: async (_, __, { canvas }) => {
        await expect(canvas.getByLabelText("Title")).toBeVisible();
      },
    },
  }),
};

export const SubmitOk: Story = {
  play: specPlay(spec, "submit.ok", {
    given: {
      desc: "a title is entered",
      run: async ({ canvas, userEvent }) => {
        const field = canvas.getByLabelText("Title");
        await userEvent.type(field, "milk");
        return { field, title: "milk" };
      },
    },
    when: {
      desc: "submit the form",
      run: (_, { canvas, userEvent }) =>
        userEvent.click(canvas.getByRole("button", { name: "Add" })),
    },
    yields: [
      {
        desc: "onSubmit receives the title",
        run: async (_, { title }, { args }) => {
          await expect(args.onSubmit).toHaveBeenCalledWith(title);
        },
      },
      {
        desc: "the field is cleared",
        run: async (_, { field }) => {
          await expect(field).toHaveValue("");
        },
      },
    ],
  }),
};
