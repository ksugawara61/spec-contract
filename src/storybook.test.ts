import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { defineSpec } from "./index.ts";
import { type SpecPlayContext, specPlay } from "./storybook.ts";

const spec = defineSpec("todo-add", {
  "render.form": {
    when: "open the add screen",
    yields: "a title field is shown",
  },
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: ["onSubmit receives the title", "the field is cleared"],
  },
});

/**
 * Stands in for Storybook's play context: `specPlay` infers the context from
 * the story's `play` property, so `canvas`, `userEvent` and `args` keep
 * these types inside every `run`.
 */
type Canvas = { getByLabelText: (text: string) => { value: string } };
type PlayContext = SpecPlayContext & {
  args: { onSubmit: (title: string) => void };
  canvas: Canvas;
  userEvent: { type: (field: { value: string }, text: string) => void };
};
type Story = { play?: (context: PlayContext) => Promise<void> | void };

const createContext = () => {
  const field = { value: "" };
  const addReport = vi.fn<SpecPlayContext["reporting"]["addReport"]>();
  const context: PlayContext = {
    args: { onSubmit: vi.fn<(title: string) => void>() },
    canvas: { getByLabelText: () => field },
    reporting: { addReport },
    userEvent: {
      type: (target, text) => {
        target.value = text;
      },
    },
  };
  return { addReport, context, field };
};

describe("specPlay", () => {
  it("runs given, when and every yields in order, then reports the case it covers", async () => {
    const { addReport, context } = createContext();
    const submitOk = {
      play: specPlay(spec, "submit.ok", {
        given: {
          desc: "a title is entered",
          run: ({ canvas, userEvent }) => {
            const field = canvas.getByLabelText("Title");
            userEvent.type(field, "milk");
            return { field, title: "milk" };
          },
        },
        when: {
          desc: "submit the form",
          run: ({ field, title }, { args }) => {
            args.onSubmit(title);
            field.value = "";
            return { submitted: title };
          },
        },
        yields: [
          {
            desc: "onSubmit receives the title",
            run: ({ submitted }, { title }, { args }) => {
              expect(args.onSubmit).toHaveBeenCalledWith(submitted);
              expect(submitted).toBe(title);
            },
          },
          {
            desc: "the field is cleared",
            run: (_, { field }) => {
              expect(field.value).toBe("");
            },
          },
        ],
      }),
    } satisfies Story;

    await submitOk.play(context);

    expect(context.args.onSubmit).toHaveBeenCalledWith("milk");
    expect(addReport).toHaveBeenCalledExactlyOnceWith({
      result: { caseId: "todo-add.submit.ok" },
      status: "passed",
      type: "spec-contract",
      version: 1,
    });
  });

  it("passes undefined as the given value to a case without given", async () => {
    const { context } = createContext();
    const seen: unknown[] = [];
    const renderForm: Story = {
      play: specPlay(spec, "render.form", {
        when: {
          desc: "open the add screen",
          run: (given, { canvas }) => {
            seen.push(given);
            return canvas.getByLabelText("Title");
          },
        },
        yields: { desc: "a title field is shown", run: () => {} },
      }),
    };

    await renderForm.play?.(context);

    expect(seen).toEqual([undefined]);
  });

  it("adds no report when a phase fails, so the case stays uncovered", async () => {
    const { addReport, context } = createContext();
    const failing: Story = {
      play: specPlay(spec, "render.form", {
        when: { desc: "open the add screen", run: () => {} },
        yields: {
          desc: "a title field is shown",
          run: () => {
            throw new Error("not shown");
          },
        },
      }),
    };

    await expect(failing.play?.(context)).rejects.toThrow("not shown");
    expect(addReport).not.toHaveBeenCalled();
  });
});

describe("specPlay types", () => {
  it("types the play context from the story's play property", () => {
    specPlay(spec, "render.form", {
      when: {
        desc: "open the add screen",
        run: (given, context) => {
          expectTypeOf(given).toEqualTypeOf<undefined>();
          expectTypeOf(context).toEqualTypeOf<SpecPlayContext>();
        },
      },
      yields: { desc: "a title field is shown", run: () => {} },
    });

    const story: Story = {
      play: specPlay(spec, "render.form", {
        when: {
          desc: "open the add screen",
          run: (_, { args, canvas, userEvent }) => {
            expectTypeOf(args.onSubmit).toEqualTypeOf<
              (title: string) => void
            >();
            expectTypeOf(canvas).toEqualTypeOf<Canvas>();
            expectTypeOf(userEvent.type).parameter(1).toBeString();
          },
        },
        yields: { desc: "a title field is shown", run: () => {} },
      }),
    };
    expectTypeOf(story.play).not.toBeUndefined();
  });

  it("follows the same rules as specIt for desc, given and yields", () => {
    const stories: Story[] = [
      {
        // @ts-expect-error desc must equal the spec's sentence
        play: specPlay(spec, "render.form", {
          when: { desc: "open the edit screen", run: () => {} },
          yields: { desc: "a title field is shown", run: () => {} },
        }),
      },
      {
        // @ts-expect-error given is required when the case declares it
        play: specPlay(spec, "submit.ok", {
          when: { desc: "submit the form", run: () => {} },
          yields: [
            { desc: "onSubmit receives the title", run: () => {} },
            { desc: "the field is cleared", run: () => {} },
          ],
        }),
      },
      {
        // @ts-expect-error given is not allowed when the case has none
        play: specPlay(spec, "render.form", {
          given: { desc: "a title is entered", run: () => {} },
          when: { desc: "open the add screen", run: () => {} },
          yields: { desc: "a title field is shown", run: () => {} },
        }),
      },
      {
        // @ts-expect-error every sentence of yields, in order
        play: specPlay(spec, "submit.ok", {
          given: { desc: "a title is entered", run: () => {} },
          when: { desc: "submit the form", run: () => {} },
          yields: [{ desc: "onSubmit receives the title", run: () => {} }],
        }),
      },
      {
        // @ts-expect-error the key must be a case of the spec
        play: specPlay(spec, "submit.ng", {
          when: { desc: "submit the form", run: () => {} },
          yields: { desc: "an error is shown", run: () => {} },
        }),
      },
    ];
    expect(stories).toHaveLength(5);
  });
});
