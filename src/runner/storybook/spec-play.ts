import { specCaseReportOf } from "../../domain/spec/meta.ts";
/**
 * `specPlay`: writes a story's play function as a case of a spec, in the same
 * given / when / yields phases as `specIt`.
 *
 * It imports nothing from Storybook. The play context is a type parameter,
 * inferred from the story's `play` property, so `canvas`, `userEvent` and
 * `args` keep the types the story gives them, and projects without
 * Storybook never load it.
 */
import {
  type RunnablePhases,
  runPhases,
  type SpecPhase,
  type SpecPhaseBodies,
  type SpecPhases,
} from "../../domain/spec/phases.ts";
import type { Spec, SpecCase, SpecCases } from "../../domain/spec/spec.ts";

/**
 * The part of Storybook's play context `specPlay` uses: the reporting API,
 * where it records the case once every phase has passed.
 */
export type SpecPlayContext = {
  reporting: {
    addReport: (report: {
      result: unknown;
      status: "failed" | "passed" | "warning";
      type: string;
      version?: number;
    }) => unknown;
  };
};

/**
 * The phases of one case. `given` is required when the case declares it.
 * Every `run` receives the story's play context last.
 */
export type SpecPlayPhases<
  Case extends SpecCase,
  Given,
  When,
  Context extends SpecPlayContext,
> = SpecPhases<Case, Given, When, Context>;

/** The keys of the cases that declare `given` */
type KeysWithGiven<Cases extends SpecCases> = {
  [Key in keyof Cases]: Cases[Key] extends { given: string } ? Key : never;
}[keyof Cases] &
  string;

/** The keys of the cases without `given` */
type KeysWithoutGiven<Cases extends SpecCases> = Exclude<
  keyof Cases & string,
  KeysWithGiven<Cases>
>;

/** The play function `specPlay` returns */
export type SpecPlayFunction<Context> = (context: Context) => Promise<void>;

/**
 * One signature for the cases with `given` and one for those without.
 *
 * `SpecPhases` decides whether `given` is required with a conditional type
 * on `Cases[Key]`. `specIt` can use it, but here `Context` is inferred from
 * the story's `play` property (the return type), and while that contextual
 * type is applied, `Cases[Key]` is not resolved yet: the intersection with
 * the unresolved conditional type collapses, and `Given` is no longer
 * inferred from `given.run`. Splitting the keys by their constraint keeps
 * every phase type free of conditional types.
 */
type SpecPlay = {
  <
    FeatureId extends string,
    Cases extends SpecCases,
    Key extends KeysWithGiven<Cases>,
    Context extends SpecPlayContext,
    Given = undefined,
    When = unknown,
  >(
    spec: Spec<FeatureId, Cases>,
    key: Key,
    phases: SpecPhaseBodies<Cases[Key], Given, When, Context> & {
      given: SpecPhase<Cases[Key]["given"] & string, (ctx: Context) => Given>;
    },
  ): SpecPlayFunction<Context>;
  <
    FeatureId extends string,
    Cases extends SpecCases,
    Key extends KeysWithoutGiven<Cases>,
    Context extends SpecPlayContext,
    When = unknown,
  >(
    spec: Spec<FeatureId, Cases>,
    key: Key,
    phases: SpecPhaseBodies<Cases[Key], undefined, When, Context> & {
      given?: never;
    },
  ): SpecPlayFunction<Context>;
};

/**
 * Returns the play function of a story that implements one case of a spec.
 *
 * The story renders before `play` runs, as in any story, so `given` runs on
 * the rendered story. Once every `yields` has passed, it adds a report that
 * tells `specCoverageReporter` which case the story covers; a story whose
 * play fails adds nothing, and the case stays uncovered.
 *
 * ```ts
 * export const SubmitOk: Story = {
 *   play: specPlay(spec, "submit.ok", {
 *     given: { desc: "a title is entered", run: ({ canvas, userEvent }) => … },
 *     when: { desc: "submit the form", run: (_, { canvas, userEvent }) => … },
 *     yields: { desc: "the todo is created", run: (_, __, { args }) => … },
 *   }),
 * };
 * ```
 */
export const specPlay: SpecPlay = (
  spec: Spec<string, SpecCases>,
  key: string,
  phases: RunnablePhases<SpecPlayContext>,
): SpecPlayFunction<SpecPlayContext> => {
  const report = specCaseReportOf(spec.caseId(key));
  return async (context) => {
    await runPhases(phases, context);
    context.reporting.addReport(report);
  };
};
