/**
 * The given / when / yields phases a test writes for one case of a spec, and
 * how they run. `specIt` (vitest) and `specPlay` (Storybook) share them, so a
 * case has the same shape whichever runner implements it; only the context
 * each `run` receives last differs.
 */
import type { SpecCase } from "./spec.ts";

/**
 * One phase: `desc` is the sentence from the spec and `run` implements it.
 *
 * `desc` is typed as the spec's literal, so the two cannot drift apart.
 * It is named `desc` so that, with keys sorted alphabetically, the sentence
 * comes right above its implementation.
 */
export type SpecPhase<Desc extends string, Run> = {
  /** The same sentence as in the spec */
  desc: Desc;
  /** The implementation of the phase */
  run: Run;
};

/**
 * Makes the `given` phase required when the case declares `given`, and
 * forbids it otherwise.
 *
 * Type arguments cannot be inferred from inside a conditional type, so the
 * return type of `given` is inferred from the optional property in
 * `SpecPhaseBodies`; this type only adds whether it is required.
 */
export type GivenPhaseRequirement<Case extends SpecCase> = Case extends {
  given: string;
}
  ? { given: SpecPhase<Case["given"], unknown> }
  : { given?: never };

/**
 * One phase for a single sentence, or `never` when `Yields` is `never`.
 * Indexing a mapped type gives `never` without a conditional type.
 */
type SinglePhase<Yields extends string, RunFn> = {
  [Desc in Yields]: SpecPhase<Desc, RunFn>;
}[Yields];

type MapYieldsToPhases<Yields extends readonly string[], RunFn> = {
  [I in keyof Yields]: SpecPhase<Yields[I] & string, RunFn>;
};

/**
 * An array of phases when the case's `yields` is an array, otherwise one phase.
 *
 * It is a union of both shapes rather than a conditional type: under a
 * conditional type, the `run` functions in an array lose their contextual
 * type while `When` is still being inferred, so a destructured parameter such
 * as `run: ({ created }) => …` fails to typecheck. The shape that does not
 * apply is `never`.
 */
export type YieldsPhase<Case extends SpecCase, RunFn> =
  | SinglePhase<Extract<Case["yields"], string>, RunFn>
  | MapYieldsToPhases<Extract<Case["yields"], readonly string[]>, RunFn>;

/**
 * The phases of one case, without the `given` requirement.
 *
 * Every `run` receives the runner's context (`Ctx`) last.
 * `yields` sees only the result of `when` and the return value of `given`.
 */
export type SpecPhaseBodies<Case extends SpecCase, Given, When, Ctx> = {
  /** The precondition. Allowed, and then required, only when the case declares `given` */
  given?: SpecPhase<Case["given"] & string, (ctx: Ctx) => Given>;
  /** The action */
  when: SpecPhase<Case["when"], (given: Awaited<Given>, ctx: Ctx) => When>;
  /** The observable outcome (Gherkin's Then) */
  yields: YieldsPhase<
    Case,
    (
      when: Awaited<When>,
      given: Awaited<Given>,
      ctx: Ctx,
    ) => void | Promise<void>
  >;
};

/** The phases of one case. `given` is required when the case declares it */
export type SpecPhases<
  Case extends SpecCase,
  Given,
  When,
  Ctx,
> = SpecPhaseBodies<Case, Given, When, Ctx> & GivenPhaseRequirement<Case>;

/** What `runPhases` needs: every `run` with its types already checked */
export type RunnablePhases<Ctx> = {
  given?: { run: (ctx: Ctx) => unknown };
  when: { run: (given: never, ctx: Ctx) => unknown };
  yields:
    | { run: (when: never, given: never, ctx: Ctx) => unknown }
    | readonly { run: (when: never, given: never, ctx: Ctx) => unknown }[];
};

/**
 * Runs `given`, then `when`, then every `yields` in order, passing each
 * result on. Without `given`, the given value is `undefined`.
 */
export const runPhases = async <Ctx>(
  phases: RunnablePhases<Ctx>,
  ctx: Ctx,
): Promise<void> => {
  const { given, when, yields } = phases;
  const givenResult = (await given?.run(ctx)) as never;
  const whenResult = (await when.run(givenResult, ctx)) as never;
  const yieldsList = Array.isArray(yields) ? yields : [yields];
  for (const y of yieldsList) {
    await y.run(whenResult, givenResult, ctx);
  }
};
