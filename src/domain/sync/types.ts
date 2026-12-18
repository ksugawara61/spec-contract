import type { DeclaredCase, ManagedTest } from "../source/types.ts";
import type { SyncLocale } from "./sentence.ts";

export type SyncPlan = {
  added: DeclaredCase[];
  renamed: { test: ManagedTest; declared: DeclaredCase }[];
  removed: ManagedTest[];
};

export type SyncStyle = {
  /** The describe name for a new block. Defaults to the feature id in PascalCase */
  describe?: string;
  locale: SyncLocale;
};

/** Replaces `start`..`end` of the source with `text` */
export type Edit = { start: number; end: number; text: string };
