import { SPEC_META_KEY } from "../../domain/spec/meta.ts";
/**
 * The arguments of `spec-contract sync`.
 */
import { SYNC_LOCALES } from "../../domain/sync/sentence.ts";
import type { SyncLocale } from "../../domain/sync/sentence.ts";

export type SyncOptions = {
  check: boolean;
  describe: string | undefined;
  locale: SyncLocale;
  testFileName: string | undefined;
  specFiles: string[];
};

export const SYNC_USAGE = `Usage: spec-contract sync <spec-file ...> [--check] [--locale en|ja] [--test <file-name>] [--describe <name>]

Writes the test file next to each spec file (test.ts, or test.tsx when it
exists) with one \`it\` per declared case, and keeps it in step: adds tests
for new cases, renames tests whose case changed, and removes tests whose case
is gone. Tests are matched by meta.${SPEC_META_KEY}.

  --check            write nothing, and exit with 1 when the file is not in step
  --locale en|ja     the language of the test titles and comments (default: en)
  --test <file-name> the test file's name, next to the spec file
  --describe <name>  the describe name for a new block (default: the feature
                     id in PascalCase, such as TodoAdd for todo-add)`;

const VALUE_OPTIONS = ["--test", "--describe", "--locale"];

const withValue = (
  options: SyncOptions,
  name: string,
  value: string,
): SyncOptions | string => {
  if (name === "--test") return { ...options, testFileName: value };
  if (name === "--describe") return { ...options, describe: value };
  const locale = SYNC_LOCALES.find((item) => item === value);
  return locale === undefined
    ? `unknown locale ${value}`
    : { ...options, locale };
};

/** Reads `args` from `index` on, or returns what is wrong with them */
const parseFrom = (
  args: string[],
  index: number,
  options: SyncOptions,
): SyncOptions | string => {
  const arg = args[index];
  if (arg === undefined) return options;
  if (arg === "--check") {
    return parseFrom(args, index + 1, { ...options, check: true });
  }
  if (VALUE_OPTIONS.includes(arg)) {
    const value = args[index + 1];
    if (value === undefined) return `${arg} needs a value`;
    const next = withValue(options, arg, value);
    return typeof next === "string" ? next : parseFrom(args, index + 2, next);
  }
  if (arg.startsWith("-")) return `unknown option ${arg}`;
  return parseFrom(args, index + 1, {
    ...options,
    specFiles: [...options.specFiles, arg],
  });
};

export const parseSyncArgs = (args: string[]): SyncOptions | string => {
  const options = parseFrom(args, 0, {
    check: false,
    describe: undefined,
    locale: "en",
    specFiles: [],
    testFileName: undefined,
  });
  if (typeof options === "string") return options;
  return options.specFiles.length === 0 ? "no spec file given" : options;
};
