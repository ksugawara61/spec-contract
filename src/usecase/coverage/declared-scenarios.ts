/**
 * What the scenario files declare, read without running them. Only the
 * Playwright reporter imports this file, so the vitest entries never load
 * oxc-parser.
 */
import { formatScenarioStep } from "../../domain/spec/scenario.ts";
import { readText } from "../../infra/fs/files.ts";
import { readDeclaredScenarios } from "../../infra/source/scenario-source.ts";

/** Scenario id → description and steps, as one line per scenario */
export const declaredScenariosOf = (files: string[]): Map<string, string> =>
  new Map(
    files.flatMap((file) =>
      readDeclaredScenarios(file, readText(file)).map(
        ({ description, given, scenarioId, steps }): [string, string] => [
          scenarioId,
          [
            description,
            `Given ${given}`,
            ...steps.map(formatScenarioStep),
          ].join(" / "),
        ],
      ),
    ),
  );
