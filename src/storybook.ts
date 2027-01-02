/**
 * `spec-contract/storybook`: writes a story's play function as a case of a
 * spec. It imports nothing from Storybook, so it is safe to load anywhere a
 * story is loaded.
 */
import { specPlay as specPlayOf } from "./runner/storybook/spec-play.ts";

/**
 * Returns the play function of a story that implements one case of a spec,
 * written in the same given / when / yields phases as `specIt`.
 */
export const specPlay = specPlayOf;

export type {
  SpecPlayContext,
  SpecPlayFunction,
  SpecPlayPhases,
} from "./runner/storybook/spec-play.ts";
